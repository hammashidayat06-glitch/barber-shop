import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';

type RouteContext = { params: Promise<{ code: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { code } = await context.params;

  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    select: {
      code: true,
      cname: true,
      serviceName: true,
      priceAtBooking: true,
      minsAtBooking: true,
      startAt: true,
      endAt: true,
      status: true,
      barber: { select: { name: true } },
      shop: { select: { name: true, slug: true, wa: true, timezone: true, cancelH: true } },
      items: {
        orderBy: { serviceName: 'asc' },
        select: {
          serviceName: true,
          unitPrice: true,
          unitMins: true,
          quantity: true,
        },
      },
    },
  });

  if (!booking) {
    return NextResponse.json({ error: 'Booking tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({ booking });
}
