'use client';

import { useState } from 'react';
import { formatRupiah } from '@/lib/format';
import { formatFullDateInTimezone, formatTimeInTimezone } from '@/lib/timezone';
import { useToast } from './ToastContext';

export interface PublicBookingLineItem {
  serviceName: string;
  unitPrice: number;
  unitMins: number;
  quantity: number;
}

export interface PublicBookingStatus {
  code: string;
  cname: string;
  serviceName: string;
  priceAtBooking: number;
  minsAtBooking: number;
  startAt: string;
  status: string;
  barberName: string;
  shopName: string;
  timezone: string;
  cancelH: number;
  initialCanCancel: boolean;
  items?: PublicBookingLineItem[];
}

export default function BookingStatusCard({
  initialBooking,
}: {
  initialBooking: PublicBookingStatus;
}) {
  const { showToast } = useToast();
  const [booking, setBooking] = useState<PublicBookingStatus>(initialBooking);
  const [last4Wa, setLast4Wa] = useState('');
  const [canceling, setCanceling] = useState(false);

  const canCancel = booking.status === 'menunggu' && booking.initialCanCancel;

  async function handleCancel() {
    if (!/^\d{4}$/.test(last4Wa.trim())) {
      return showToast('Masukkan 4 digit terakhir nomor WhatsApp Anda.');
    }
    if (!window.confirm('Batalkan booking ini?')) {
      return;
    }

    setCanceling(true);
    try {
      const res = await fetch(
        `/api/public/bookings/${encodeURIComponent(booking.code)}/cancel`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ last4Wa: last4Wa.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Tidak bisa dibatalkan.');
        return;
      }
      setBooking(prev => ({ ...prev, status: 'batal' }));
      showToast('Booking dibatalkan.');
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setCanceling(false);
    }
  }

  return (
    <>
      <h2>{booking.shopName}</h2>
      <div className="card">
        <div className="item-head">
          <b>{booking.items && booking.items.length > 0 ? 'Rincian layanan' : booking.serviceName}</b>
          <span className={`badge ${booking.status}`}>{booking.status}</span>
        </div>
        {booking.items && booking.items.length > 0 && (
          <ul className="item-breakdown">
            {booking.items.map((item, idx) => (
              <li key={`${item.serviceName}-${idx}`}>
                <span>
                  {item.quantity > 1 ? `${item.quantity}× ` : ''}
                  {item.serviceName}
                </span>
                <span className="item-breakdown-meta">
                  {formatRupiah(item.unitPrice * item.quantity)} · {item.unitMins * item.quantity} mnt
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="booking-summary-total">
          <span>Total ({booking.minsAtBooking} menit)</span>
          <span>{formatRupiah(booking.priceAtBooking)}</span>
        </div>
        <p className="muted" style={{ margin: '10px 0 0' }}>
          dengan <b style={{ color: 'var(--color-text)' }}>{booking.barberName}</b>
          <br />
          {formatFullDateInTimezone(booking.startAt, booking.timezone)}, jam{' '}
          {formatTimeInTimezone(booking.startAt, booking.timezone)}
          <br />
          Atas nama {booking.cname}
        </p>
      </div>

      {canCancel ? (
        <div className="card">
          <label style={{ marginTop: 0 }}>
            Verifikasi pembatalan — masukkan 4 digit terakhir nomor WhatsApp Anda
            <input
              inputMode="numeric"
              maxLength={4}
              placeholder="Contoh: 6789"
              value={last4Wa}
              onChange={e => setLast4Wa(e.target.value.replace(/\D/g, '').slice(0, 4))}
              disabled={canceling}
            />
          </label>
          <button type="button" className="danger" onClick={handleCancel} disabled={canceling}>
            {canceling ? 'Membatalkan...' : 'Batalkan booking'}
          </button>
        </div>
      ) : booking.status === 'menunggu' ? (
        <p className="muted">
          Pembatalan hanya bisa sampai {booking.cancelH} jam sebelum jadwal. Hubungi barbershop
          untuk perubahan.
        </p>
      ) : null}
    </>
  );
}
