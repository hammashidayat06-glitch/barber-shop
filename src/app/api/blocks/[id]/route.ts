import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerShop } from '@/lib/auth';

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;

  // Anti-IDOR: pastikan block milik shop yang sedang login
  const existing = await prisma.block.findFirst({
    where: { id, shopId: auth.shop.id },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Slot blokir tidak ditemukan.' }, { status: 404 });
  }

  await prisma.block.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
