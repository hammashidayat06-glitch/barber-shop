'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { TIMEZONE_OPTIONS, type SupportedTimezone } from '@/lib/timezone';
import { useToast } from './ToastContext';

export default function ShopSetupForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [wa, setWa] = useState('');
  const [timezone, setTimezone] = useState<SupportedTimezone>('Asia/Jakarta');
  const [loading, setLoading] = useState(false);

  async function handleSave() {
    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!name.trim() || !cleanSlug) {
      return showToast('Isi nama dan alamat link.');
    }

    setLoading(true);
    try {
      const res = await fetch('/api/shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), slug: cleanSlug, wa: wa.trim(), timezone }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || 'Gagal menyimpan barbershop.');
        return;
      }

      showToast('Barbershop berhasil disiapkan!');
      router.refresh();
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <h2>Siapkan barbershop Anda</h2>
      <div className="card">
        <label>
          Nama barbershop
          <input value={name} onChange={e => setName(e.target.value)} disabled={loading} />
        </label>
        <label>
          Alamat link (huruf kecil, tanpa spasi)
          <input
            placeholder="captain-barbershop"
            value={slug}
            onChange={e => setSlug(e.target.value)}
            disabled={loading}
          />
        </label>
        <label>
          Nomor WhatsApp
          <input
            inputMode="tel"
            placeholder="08123456789"
            value={wa}
            onChange={e => setWa(e.target.value)}
            disabled={loading}
          />
        </label>
        <label>
          Zona waktu barbershop
          <select
            value={timezone}
            onChange={e => setTimezone(e.target.value as SupportedTimezone)}
            disabled={loading}
          >
            {TIMEZONE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={handleSave} disabled={loading}>
          {loading ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
      <p className="muted">
        Layanan dan satu kapster contoh akan dibuatkan otomatis. Anda bisa mengubahnya nanti.
      </p>
    </>
  );
}
