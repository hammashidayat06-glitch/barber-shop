import { Prisma } from '@prisma/client';
import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  formatServiceSummary,
  generateBookingCode,
  MS_PER_MINUTE,
} from '@/lib/format';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  getLocalDayOfWeek,
  getTodayKeyInTimezone,
  localDateTimeToUtc,
  shiftDateKey,
  toDateKeyInTimezone,
} from '@/lib/timezone';
import { createPublicBookingSchema, formatZodError } from '@/lib/validation';

class BookingConflictError extends Error {
  constructor() {
    super('Jam itu baru saja diambil. Pilih jam lain.');
  }
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`public:booking:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan booking. Coba lagi dalam ${limit.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = createPublicBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const { shopSlug, barberId, items: requestedItems, cname, cwa, startAt: startAtIso } = parsed.data;
  const startAt = new Date(startAtIso);

  if (Number.isNaN(startAt.getTime()) || startAt.getTime() <= Date.now()) {
    return NextResponse.json({ error: 'Pilih jam yang masih akan datang.' }, { status: 400 });
  }

  const requestedServiceIds = requestedItems.map(item => item.serviceId);

  const shop = await prisma.shop.findUnique({
    where: { slug: shopSlug },
    include: {
      services: {
        where: { id: { in: requestedServiceIds }, active: true },
        orderBy: { name: 'asc' },
      },
      barbers: { where: { id: barberId, active: true }, take: 1 },
    },
  });

  if (!shop) {
    return NextResponse.json({ error: 'Barbershop tidak ditemukan.' }, { status: 404 });
  }

  const barber = shop.barbers[0];

  if (!barber) {
    return NextResponse.json({ error: 'Kapster tidak tersedia.' }, { status: 400 });
  }

  if (shop.services.length !== requestedServiceIds.length) {
    return NextResponse.json(
      { error: 'Sebagian layanan yang dipilih tidak tersedia atau sudah dinonaktifkan.' },
      { status: 400 }
    );
  }

  const quantityMap = new Map(requestedItems.map(item => [item.serviceId, item.quantity]));

  const resolvedItems = shop.services.map(svc => ({
    serviceId: svc.id,
    serviceName: svc.name,
    unitPrice: svc.price,
    unitMins: svc.mins,
    quantity: quantityMap.get(svc.id) ?? 1,
  }));

  const totalPrice = resolvedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const totalMins = resolvedItems.reduce((sum, item) => sum + item.unitMins * item.quantity, 0);
  const serviceSummary = formatServiceSummary(resolvedItems);
  const primaryServiceId = resolvedItems[0].serviceId;

  const endAt = new Date(startAt.getTime() + totalMins * MS_PER_MINUTE);

  // Validasi tanggal & jam operasional sesuai zona waktu barbershop
  const bookingDateKey = toDateKeyInTimezone(startAt, shop.timezone);
  const todayKey = getTodayKeyInTimezone(shop.timezone);
  const maxDateKey = shiftDateKey(todayKey, shop.aheadD);

  if (bookingDateKey < todayKey || bookingDateKey > maxDateKey) {
    return NextResponse.json(
      { error: `Booking hanya tersedia sampai ${shop.aheadD} hari ke depan.` },
      { status: 400 }
    );
  }

  const dayOfWeek = getLocalDayOfWeek(bookingDateKey);
  if (shop.closedDow.includes(dayOfWeek)) {
    return NextResponse.json({ error: 'Barbershop libur di tanggal tersebut.' }, { status: 400 });
  }

  if (barber.closedDow.includes(dayOfWeek)) {
    return NextResponse.json(
      { error: `${barber.name} sedang libur di tanggal tersebut.` },
      { status: 400 }
    );
  }

  const openUtc = localDateTimeToUtc(bookingDateKey, shop.openT, shop.timezone);
  const closeUtc = localDateTimeToUtc(bookingDateKey, shop.closeT, shop.timezone);

  if (startAt.getTime() < openUtc.getTime() || endAt.getTime() > closeUtc.getTime()) {
    return NextResponse.json(
      { error: 'Jam yang dipilih di luar jam operasional barbershop.' },
      { status: 400 }
    );
  }

  // Transaksi Serializable dengan retry pada serialization conflict (P2034)
  const MAX_RETRIES = 2;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const booking = await prisma.$transaction(
        async tx => {
          const conflictBooking = await tx.booking.findFirst({
            where: {
              barberId: barber.id,
              status: 'menunggu',
              startAt: { lt: endAt },
              endAt: { gt: startAt },
            },
            select: { id: true },
          });

          if (conflictBooking) {
            throw new BookingConflictError();
          }

          const conflictBlock = await tx.block.findFirst({
            where: {
              barberId: barber.id,
              startAt: { lt: endAt },
              endAt: { gt: startAt },
            },
            select: { id: true },
          });

          if (conflictBlock) {
            throw new BookingConflictError();
          }

          return tx.booking.create({
            data: {
              code: generateBookingCode(),
              shopId: shop.id,
              barberId: barber.id,
              serviceId: primaryServiceId,
              serviceName: serviceSummary,
              priceAtBooking: totalPrice,
              minsAtBooking: totalMins,
              cname,
              cwa,
              startAt,
              endAt,
              status: 'menunggu',
              items: {
                create: resolvedItems,
              },
            },
            select: {
              code: true,
              startAt: true,
              serviceName: true,
              priceAtBooking: true,
              minsAtBooking: true,
              items: {
                orderBy: { serviceName: 'asc' },
                select: {
                  serviceId: true,
                  serviceName: true,
                  unitPrice: true,
                  unitMins: true,
                  quantity: true,
                },
              },
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );

      return NextResponse.json({ code: booking.code, booking }, { status: 201 });
    } catch (error) {
      if (error instanceof BookingConflictError) {
        return NextResponse.json({ error: error.message, code: 'SLOT_CONFLICT' }, { status: 409 });
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002') &&
        attempt < MAX_RETRIES
      ) {
        continue;
      }
      throw error;
    }
  }

  return NextResponse.json(
    { error: 'Jam itu baru saja diambil. Pilih jam lain.' },
    { status: 409 }
  );
}
