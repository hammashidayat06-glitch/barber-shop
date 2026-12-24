import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { formatZodError, resetPasswordSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`auth:reset:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak percobaan. Coba lagi dalam ${limit.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const { token, password } = parsed.data;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return NextResponse.json(
      { error: 'Link reset password tidak valid atau sudah kedaluwarsa.' },
      { status: 400 }
    );
  }

  const passwordHash = await hashPassword(password);
  const now = new Date();

  const updated = await prisma.$transaction(async tx => {
    // Klaim token secara atomik agar tidak bisa dipakai dua kali secara bersamaan
    const claimed = await tx.passwordResetToken.updateMany({
      where: {
        id: record.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (claimed.count !== 1) {
      return false;
    }

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    });

    return true;
  });

  if (!updated) {
    return NextResponse.json(
      { error: 'Link reset password tidak valid atau sudah digunakan.' },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, message: 'Password berhasil diperbarui. Silakan masuk.' });
}
