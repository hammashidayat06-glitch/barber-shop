import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerShop } from '@/lib/auth';
import { formatTimeInTimezone, localDateTimeToUtc } from '@/lib/timezone';
import { createBlockSchema, formatZodError } from '@/lib/validation';

export async function GET() {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  const blocks = await prisma.block.findMany({
    where: {
      shopId: auth.shop.id,
      endAt: { gte: new Date() },
    },
    include: {
      barber: { select: { id: true, name: true } },
    },
    orderBy: { startAt: 'asc' },
  });

  return NextResponse.json({ blocks });
}

export async function POST(request: NextRequest) {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = createBlockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  // Anti-IDOR: pastikan kapster milik shop yang sedang login
  const barber = await prisma.barber.findFirst({
    where: { id: parsed.data.barberId, shopId: auth.shop.id },
    select: { id: true, name: true },
  });

  if (!barber) {
    return NextResponse.json({ error: 'Kapster tidak ditemukan.' }, { status: 404 });
  }

  const startAt = localDateTimeToUtc(parsed.data.date, parsed.data.fromTime, auth.shop.timezone);
  const endAt = localDateTimeToUtc(parsed.data.date, parsed.data.toTime, auth.shop.timezone);

  // Cek apakah sudah ada booking berstatus "menunggu" pada rentang waktu yang akan diblokir
  if (!parsed.data.force) {
    const conflictingBookings = await prisma.booking.findMany({
      where: {
        shopId: auth.shop.id,
        barberId: barber.id,
        status: 'menunggu',
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
      select: { id: true, cname: true, startAt: true, serviceName: true },
      orderBy: { startAt: 'asc' },
    });

    if (conflictingBookings.length > 0) {
      return NextResponse.json(
        {
          error: `Ada ${conflictingBookings.length} booking berstatus menunggu pada jam tersebut.`,
          code: 'BLOCK_BOOKING_CONFLICT',
          conflicts: conflictingBookings.map(b => ({
            id: b.id,
            cname: b.cname,
            serviceName: b.serviceName,
            time: formatTimeInTimezone(b.startAt, auth.shop.timezone),
          })),
        },
        { status: 409 }
      );
    }
  }

  const block = await prisma.block.create({
    data: {
      shopId: auth.shop.id,
      barberId: barber.id,
      startAt,
      endAt,
    },
    include: {
      barber: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ block }, { status: 201 });
}
