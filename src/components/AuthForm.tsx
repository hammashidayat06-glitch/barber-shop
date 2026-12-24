'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from './ToastContext';

export default function AuthForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function authenticate(mode: 'login' | 'register') {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      return showToast('Isi email dan password terlebih dahulu.');
    }
    if (password.length < 6) {
      return showToast('Password minimal 6 karakter.');
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || 'Terjadi kesalahan. Coba lagi.');
        return;
      }

      if (mode === 'register') {
        showToast('Pendaftaran berhasil!');
      }

      router.push('/admin');
      router.refresh();
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h2>Masuk atau daftar sebagai pemilik</h2>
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
      <label>
        Password (minimal 6 karakter)
        <div className="password-field">
          <input
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            disabled={loading}
            onKeyDown={e => {
              if (e.key === 'Enter') authenticate('login');
            }}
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
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="row" style={{ marginTop: 0 }}>
          <button type="button" onClick={() => authenticate('login')} disabled={loading}>
            {loading ? 'Memproses...' : 'Masuk'}
          </button>
          <button
            type="button"
            className="ghost"
            onClick={() => authenticate('register')}
            disabled={loading}
          >
            Daftar
          </button>
        </div>
        <Link href="/reset-password" className="inline-link" style={{ fontSize: '0.85rem' }}>
          Lupa password?
        </Link>
      </div>
    </div>
  );
}
