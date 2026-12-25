import { prisma } from '@/lib/prisma';
import { MS_PER_HOUR } from '@/lib/format';
import BookingStatusCard from '@/components/BookingStatusCard';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ code: string }> };

export default async function BookingStatusPage({ params }: PageProps) {
  const { code } = await params;

  const booking = await prisma.booking.findUnique({
    where: { code: code.toUpperCase() },
    select: {
      code: true,
      cname: true,
      serviceName: true,
      priceAtBooking: true,
      minsAtBooking: true,
      startAt: true,
      status: true,
      barber: { select: { name: true } },
      shop: { select: { name: true, timezone: true, cancelH: true } },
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
    return (
      <>
        <h2>Booking tidak ditemukan</h2>
        <p className="muted">Periksa kembali kode booking Anda.</p>
      </>
    );
  }

  const initialCanCancel =
    booking.status === 'menunggu' &&
    booking.startAt.getTime() - Date.now() > booking.shop.cancelH * MS_PER_HOUR;

  return (
    <BookingStatusCard
      initialBooking={{
        code: booking.code,
        cname: booking.cname,
        serviceName: booking.serviceName,
        priceAtBooking: booking.priceAtBooking,
        minsAtBooking: booking.minsAtBooking,
        startAt: booking.startAt.toISOString(),
        status: booking.status,
        barberName: booking.barber.name,
        shopName: booking.shop.name,
        timezone: booking.shop.timezone,
        cancelH: booking.shop.cancelH,
        initialCanCancel,
        items: booking.items,
      }}
    />
  );
}
