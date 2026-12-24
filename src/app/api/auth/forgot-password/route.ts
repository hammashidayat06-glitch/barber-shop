import crypto from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { forgotPasswordSchema, formatZodError } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`auth:forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak permintaan reset. Coba lagi dalam ${limit.retryAfterSec} detik.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: formatZodError(parsed.error) }, { status: 400 });
  }

  const { email } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });

  let devResetUrl: string | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 menit

    // Invalidasi token reset lama yang belum terpakai sebelum membuat token baru
    await prisma.$transaction([
      prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      }),
    ]);

    const appUrl = process.env.APP_URL || request.nextUrl.origin;
    const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

    if (process.env.NODE_ENV !== 'production') {
      console.info(`[AntriCukur] Link reset password untuk ${user.email}: ${resetUrl}`);
      devResetUrl = resetUrl;
    }
    // Di produksi: kirim `resetUrl` melalui layanan email (misal Resend / SMTP).
  }

  return NextResponse.json({
    message: 'Jika email terdaftar, instruksi reset password telah dibuat (berlaku 30 menit).',
    ...(devResetUrl ? { devResetUrl } : {}),
  });
}
