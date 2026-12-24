import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import BookingFlow from '@/components/BookingFlow';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const shop = await prisma.shop.findUnique({
    where: { slug },
    select: { name: true },
  });

  if (!shop) {
    return { title: 'Halaman tidak ditemukan — AntriCukur' };
  }

  return {
    title: `Booking ${shop.name} — AntriCukur`,
    description: `Booking potong rambut online di ${shop.name}. Pilih layanan, kapster, dan jam yang masih kosong.`,
  };
}

export default async function BookingPage({ params }: PageProps) {
  const { slug } = await params;

  const shop = await prisma.shop.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      wa: true,
      timezone: true,
      openT: true,
      closeT: true,
      closedDow: true,
      cancelH: true,
      aheadD: true,
      services: {
        where: { active: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, price: true, mins: true },
      },
      barbers: {
        where: { active: true },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, closedDow: true },
      },
    },
  });

  if (!shop) {
    return (
      <>
        <h2>Halaman tidak ditemukan</h2>
        <p className="muted">Periksa kembali link booking barbershop.</p>
      </>
    );
  }

  return <BookingFlow shop={shop} />;
}
