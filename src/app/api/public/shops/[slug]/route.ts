import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { slug } = await context.params;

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
    return NextResponse.json({ error: 'Barbershop tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({ shop });
}
