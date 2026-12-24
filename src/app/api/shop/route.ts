import { Prisma } from '@prisma/client';
import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireOwnerShop, requireSessionUser } from '@/lib/auth';
import { DEFAULT_SERVICES } from '@/lib/format';
import { createShopSchema, formatZodError, updateShopSchema } from '@/lib/validation';

export async function GET() {
  const auth = await requireSessionUser();
  if (auth.errorResponse) return auth.errorResponse;

  const shop = await prisma.shop.findUnique({
    where: { ownerId: auth.user.userId },
  });

  return NextResponse.json({ shop });
}

export async function POST(request: NextRequest) {
  const auth = await requireSessionUser();
  if (auth.errorResponse) return auth.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = createShopSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const existingOwnerShop = await prisma.shop.findUnique({
    where: { ownerId: auth.user.userId },
    select: { id: true },
  });
  if (existingOwnerShop) {
    return NextResponse.json({ error: 'Akun Anda sudah memiliki barbershop.' }, { status: 409 });
  }

  try {
    const shop = await prisma.$transaction(async tx => {
      const created = await tx.shop.create({
        data: {
          ownerId: auth.user.userId,
          name: parsed.data.name,
          slug: parsed.data.slug,
          wa: parsed.data.wa,
          timezone: parsed.data.timezone,
        },
      });

      await tx.service.createMany({
        data: DEFAULT_SERVICES.map(svc => ({
          shopId: created.id,
          name: svc.name,
          price: svc.price,
          mins: svc.mins,
        })),
      });

      await tx.barber.create({
        data: {
          shopId: created.id,
          name: 'Kapster 1',
        },
      });

      return created;
    });

    return NextResponse.json({ shop }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { error: 'Alamat link sudah dipakai, pilih yang lain.' },
        { status: 409 }
      );
    }
    throw error;
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireOwnerShop();
  if (auth.errorResponse) return auth.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = updateShopSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const shop = await prisma.shop.update({
    where: { id: auth.shop.id },
    data: {
      name: parsed.data.name,
      wa: parsed.data.wa,
      timezone: parsed.data.timezone,
      openT: parsed.data.openT,
      closeT: parsed.data.closeT,
      closedDow: parsed.data.closedDow,
      cancelH: parsed.data.cancelH,
      aheadD: parsed.data.aheadD,
    },
  });

  return NextResponse.json({ shop });
}
