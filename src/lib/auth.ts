import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { Shop } from '@prisma/client';
import { prisma } from './prisma';
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  type SessionPayload,
  verifySessionToken,
} from './session';

const BCRYPT_ROUNDS = 10;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return verifySessionToken(token);
}

export async function requireSessionUser(): Promise<
  { user: SessionPayload; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const session = await getSessionUser();
  if (!session) {
    return {
      errorResponse: NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 }),
    };
  }

  // Pastikan user masih ada di database (mencegah FK error bila user dihapus / DB di-reset)
  const dbUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true },
  });

  if (!dbUser) {
    await clearSessionCookie();
    return {
      errorResponse: NextResponse.json(
        { error: 'Sesi tidak lagi berlaku. Silakan masuk kembali.' },
        { status: 401 }
      ),
    };
  }

  return { user: { userId: dbUser.id, email: dbUser.email } };
}

/**
 * Memastikan user login dan sudah memiliki Shop.
 * Dipakai di semua route pemilik untuk mencegah IDOR lintas barbershop.
 */
export async function requireOwnerShop(): Promise<
  | { user: SessionPayload; shop: Shop; errorResponse?: never }
  | { user?: never; shop?: never; errorResponse: NextResponse }
> {
  const auth = await requireSessionUser();
  if (auth.errorResponse) {
    return { errorResponse: auth.errorResponse };
  }

  const shop = await prisma.shop.findUnique({
    where: { ownerId: auth.user.userId },
  });

  if (!shop) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Barbershop belum disiapkan.' },
        { status: 404 }
      ),
    };
  }

  return { user: auth.user, shop };
}
