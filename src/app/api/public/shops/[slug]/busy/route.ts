import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDayRangeUtc } from '@/lib/timezone';
import { DATE_KEY_REGEX } from '@/lib/validation';

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { slug } = await context.params;
  const dateParam = request.nextUrl.searchParams.get('date');

  if (!dateParam || !DATE_KEY_REGEX.test(dateParam)) {
    return NextResponse.json({ error: 'Parameter tanggal (YYYY-MM-DD) wajib diisi.' }, { status: 400 });
  }

  const shop = await prisma.shop.findUnique({
    where: { slug },
    select: { id: true, timezone: true },
  });

  if (!shop) {
    return NextResponse.json({ error: 'Barbershop tidak ditemukan.' }, { status: 404 });
  }

  const { startUtc, endUtc } = getDayRangeUtc(dateParam, shop.timezone);

  const [bookings, blocks] = await Promise.all([
    prisma.booking.findMany({
      where: {
        shopId: shop.id,
        status: 'menunggu',
        startAt: { lt: endUtc },
        endAt: { gt: startUtc },
      },
      select: { barberId: true, startAt: true, endAt: true },
    }),
    prisma.block.findMany({
      where: {
        shopId: shop.id,
        startAt: { lt: endUtc },
        endAt: { gt: startUtc },
      },
      select: { barberId: true, startAt: true, endAt: true },
    }),
  ]);

  const busy = [...bookings, ...blocks].map(item => ({
    barberId: item.barberId,
    startAt: item.startAt.toISOString(),
    endAt: item.endAt.toISOString(),
  }));

  return NextResponse.json({ busy });
}
