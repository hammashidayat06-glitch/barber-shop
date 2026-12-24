import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { extractLast4Digits, MS_PER_HOUR } from '@/lib/format';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { cancelBookingSchema, formatZodError } from '@/lib/validation';

type RouteContext = { params: Promise<{ code: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`public:cancel:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan. Coba lagi dalam ${limit.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  const { code } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = cancelBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      shop: { select: { cancelH: true } },
    },
  });

  if (!booking) {
    return NextResponse.json({ error: 'Booking tidak ditemukan.' }, { status: 404 });
  }

  if (booking.status !== 'menunggu') {
    return NextResponse.json({ error: 'Booking ini tidak dapat dibatalkan lagi.' }, { status: 400 });
  }

  // Verifikasi 4 digit terakhir nomor WhatsApp pelanggan
  const expectedLast4 = extractLast4Digits(booking.cwa);
  if (parsed.data.last4Wa !== expectedLast4) {
    return NextResponse.json(
      { error: '4 digit terakhir nomor WhatsApp tidak cocok.' },
      { status: 403 }
    );
  }

  const msRemaining = booking.startAt.getTime() - Date.now();
  if (msRemaining <= booking.shop.cancelH * MS_PER_HOUR) {
    return NextResponse.json(
      {
        error: `Pembatalan hanya bisa sampai ${booking.shop.cancelH} jam sebelum jadwal. Hubungi barbershop untuk perubahan.`,
      },
      { status: 400 }
    );
  }

  const updated = await prisma.booking.updateMany({
    where: { id: booking.id, status: 'menunggu' },
    data: { status: 'batal' },
  });

  if (updated.count !== 1) {
    return NextResponse.json({ error: 'Booking ini tidak dapat dibatalkan lagi.' }, { status: 409 });
  }

  return NextResponse.json({ ok: true, message: 'Booking dibatalkan.' });
}
