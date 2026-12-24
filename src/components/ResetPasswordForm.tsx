'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from './ToastContext';

export default function ResetPasswordForm({ token }: { token?: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRequestReset() {
    if (!email.trim()) {
      return showToast('Isi email akun Anda.');
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal memproses permintaan.');
        return;
      }
      showToast(data.message);
      if (data.devResetUrl) {
        setDevResetUrl(data.devResetUrl);
      }
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmReset() {
    if (password.length < 6) {
      return showToast('Password baru minimal 6 karakter.');
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal memperbarui password.');
        return;
      }
      showToast(data.message || 'Password diperbarui.');
      router.push('/');
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }

  if (token) {
    return (
      <div className="card">
        <h2>Buat password baru</h2>
        <label>
          Password baru (minimal 6 karakter)
          <div className="password-field">
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={loading}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(prev => !prev)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              aria-pressed={showPassword}
            >
              {showPassword ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83" />
                  <path d="M9.88 5.09A10.94 10.94 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.32 4.32" />
                  <path d="M6.61 6.61A17.6 17.6 0 0 0 2 12s3.5 7 10 7a10.9 10.9 0 0 0 4.12-.81" />
                  <line x1="2" y1="2" x2="22" y2="22" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
        </label>
        <div className="row">
          <button type="button" onClick={handleConfirmReset} disabled={loading}>
            {loading ? 'Menyimpan...' : 'Simpan password baru'}
          </button>
          <Link href="/" className="inline-link">
            Kembali ke beranda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>Lupa password</h2>
      <p className="muted">
        Masukkan email pemilik barbershop Anda untuk membuat tautan reset password.
      </p>
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          disabled={loading}
        />
      </label>
      <div className="row">
        <button type="button" onClick={handleRequestReset} disabled={loading}>
          {loading ? 'Memproses...' : 'Buat tautan reset'}
        </button>
        <Link href="/" className="inline-link">
          Kembali ke beranda
        </Link>
      </div>
      {devResetUrl && (
        <p className="muted" style={{ marginTop: 14 }}>
          Mode development — klik tautan reset ini:
          <a href={devResetUrl} className="link-box">
            {devResetUrl}
          </a>
        </p>
      )}
    </div>
  );
}
