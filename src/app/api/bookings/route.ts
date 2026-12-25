import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerShop } from '@/lib/auth';
import { getDayRangeUtc, getTodayKeyInTimezone } from '@/lib/timezone';
import { DATE_KEY_REGEX } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  const dateParam = request.nextUrl.searchParams.get('date');
  const dateKey =
    dateParam && DATE_KEY_REGEX.test(dateParam)
      ? dateParam
      : getTodayKeyInTimezone(auth.shop.timezone);

  const { startUtc, endUtc } = getDayRangeUtc(dateKey, auth.shop.timezone);

  const bookings = await prisma.booking.findMany({
    where: {
      shopId: auth.shop.id,
      startAt: {
        gte: startUtc,
        lt: endUtc,
      },
    },
    include: {
      barber: { select: { id: true, name: true } },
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
    orderBy: { startAt: 'asc' },
  });

  return NextResponse.json({ date: dateKey, bookings });
}
