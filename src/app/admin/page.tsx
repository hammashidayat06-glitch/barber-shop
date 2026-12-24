import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import AdminDashboard from '@/components/AdminDashboard';
import ShopSetupForm from '@/components/ShopSetupForm';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getSessionUser();
  if (!session) {
    redirect('/');
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      shop: true,
    },
  });

  if (!dbUser) {
    redirect('/');
  }

  const shop = dbUser.shop;

  if (!shop) {
    return <ShopSetupForm />;
  }

  return (
    <AdminDashboard
      initialShop={{
        id: shop.id,
        name: shop.name,
        slug: shop.slug,
        wa: shop.wa,
        timezone: shop.timezone,
        openT: shop.openT,
        closeT: shop.closeT,
        closedDow: shop.closedDow,
        cancelH: shop.cancelH,
        aheadD: shop.aheadD,
      }}
    />
  );
}
