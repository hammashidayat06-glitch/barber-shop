import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerShop } from '@/lib/auth';
import { createBarberSchema, formatZodError } from '@/lib/validation';

export async function GET() {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  const barbers = await prisma.barber.findMany({
    where: { shopId: auth.shop.id },
    orderBy: { name: 'asc' },
  });

  return NextResponse.json({ barbers });
}

export async function POST(request: NextRequest) {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = createBarberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const barber = await prisma.barber.create({
    data: {
      shopId: auth.shop.id,
      name: parsed.data.name,
      closedDow: parsed.data.closedDow,
    },
  });

  return NextResponse.json({ barber }, { status: 201 });
}
