import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerShop } from '@/lib/auth';
import { createServiceSchema, formatZodError } from '@/lib/validation';

export async function GET() {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  const services = await prisma.service.findMany({
    where: { shopId: auth.shop.id },
    orderBy: { name: 'asc' },
  });

  return NextResponse.json({ services });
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

  const parsed = createServiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const service = await prisma.service.create({
    data: {
      shopId: auth.shop.id,
      name: parsed.data.name,
      price: parsed.data.price,
      mins: parsed.data.mins,
    },
  });

  return NextResponse.json({ service }, { status: 201 });
}
