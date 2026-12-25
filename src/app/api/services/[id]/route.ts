import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerShop } from '@/lib/auth';
import { formatZodError, updateServiceSchema } from '@/lib/validation';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = updateServiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  // Anti-IDOR: pastikan layanan milik shop yang sedang login
  const existing = await prisma.service.findFirst({
    where: { id, shopId: auth.shop.id },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Layanan tidak ditemukan.' }, { status: 404 });
  }

  const service = await prisma.service.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.price !== undefined ? { price: parsed.data.price } : {}),
      ...(parsed.data.mins !== undefined ? { mins: parsed.data.mins } : {}),
      ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
    },
  });

  return NextResponse.json({ service });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;

  // Anti-IDOR: pastikan layanan milik shop yang sedang login
  const existing = await prisma.service.findFirst({
    where: { id, shopId: auth.shop.id },
    include: { _count: { select: { bookings: true, bookingItems: true } } },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Layanan tidak ditemukan.' }, { status: 404 });
  }

  if (existing._count.bookings > 0 || existing._count.bookingItems > 0) {
    return NextResponse.json(
      {
        error:
          'Layanan ini sudah memiliki riwayat booking sehingga tidak bisa dihapus permanen. Gunakan tombol "Nonaktifkan" agar riwayat jadwal tetap aman.',
      },
      { status: 409 }
    );
  }

  await prisma.service.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
