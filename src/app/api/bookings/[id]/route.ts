import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerShop } from '@/lib/auth';
import { formatZodError, updateBookingStatusSchema } from '@/lib/validation';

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

  const parsed = updateBookingStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  // Anti-IDOR: pastikan booking milik shop yang sedang login
  const existing = await prisma.booking.findFirst({
    where: { id, shopId: auth.shop.id },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Booking tidak ditemukan.' }, { status: 404 });
  }

  const booking = await prisma.booking.update({
    where: { id: existing.id },
    data: { status: parsed.data.status },
  });

  return NextResponse.json({ booking });
}
