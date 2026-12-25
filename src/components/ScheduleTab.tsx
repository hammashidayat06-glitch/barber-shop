'use client';

import { useCallback, useEffect, useState } from 'react';
import { buildWhatsAppUrl, formatRupiah } from '@/lib/format';
import { formatTimeInTimezone, getTodayKeyInTimezone, shiftDateKey } from '@/lib/timezone';
import type { ShopDto } from './AdminDashboard';
import { useToast } from './ToastContext';

interface BookingLineItem {
  serviceId: string;
  serviceName: string;
  unitPrice: number;
  unitMins: number;
  quantity: number;
}

interface BookingItem {
  id: string;
  code: string;
  cname: string;
  cwa: string;
  serviceName: string;
  priceAtBooking: number;
  minsAtBooking: number;
  startAt: string;
  status: string;
  barber: { id: string; name: string };
  items?: BookingLineItem[];
}

export default function ScheduleTab({ shop }: { shop: ShopDto }) {
  const { showToast } = useToast();
  const [selectedDate, setSelectedDate] = useState(() => getTodayKeyInTimezone(shop.timezone));
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadBookings = useCallback(
    async (dateKey: string, signal?: AbortSignal) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/bookings?date=${encodeURIComponent(dateKey)}`, { signal });
        const data = await res.json();
        if (signal?.aborted) return;
        if (!res.ok) {
          showToast(data.error || 'Gagal memuat jadwal.');
          return;
        }
        setBookings(data.bookings || []);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        showToast('Gagal terhubung ke server.');
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [showToast]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadBookings(selectedDate, controller.signal);
    return () => controller.abort();
  }, [selectedDate, loadBookings]);

  async function updateStatus(id: string, status: 'selesai' | 'batal') {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal mengubah status.');
        return;
      }
      loadBookings(selectedDate);
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setUpdatingId(null);
    }
  }

  const grouped = bookings.reduce<Record<string, BookingItem[]>>((acc, item) => {
    const key = item.barber?.name || 'Kapster';
    acc[key] ??= [];
    acc[key].push(item);
    return acc;
  }, {});

  const entries = Object.entries(grouped);

  return (
    <>
      <div className="row">
        <button
          type="button"
          className="ghost"
          aria-label="Hari sebelumnya"
          onClick={() => setSelectedDate(prev => shiftDateKey(prev, -1))}
        >
          &lt;
        </button>
        <input
          type="date"
          className="date-input"
          value={selectedDate}
          onChange={e => setSelectedDate(e.target.value || selectedDate)}
        />
        <button
          type="button"
          className="ghost"
          aria-label="Hari berikutnya"
          onClick={() => setSelectedDate(prev => shiftDateKey(prev, 1))}
        >
          &gt;
        </button>
      </div>

      {loading ? (
        <div className="skeleton skeleton-card" />
      ) : entries.length === 0 ? (
        <p className="muted">Belum ada booking di tanggal ini.</p>
      ) : (
        entries.map(([barberName, items]) => (
          <div key={barberName}>
            <h3>{barberName}</h3>
            {items.map(item => {
              const jam = formatTimeInTimezone(item.startAt, shop.timezone);
              const reminderText = `Halo ${item.cname}, mengingatkan jadwal ${item.serviceName} hari ini jam ${jam} di ${shop.name}. Sampai jumpa!`;
              return (
                <div key={item.id} className={`item-card ${item.status}`}>
                  <div className="item-head">
                    <div>
                      <b>{jam}</b> · {item.cname}
                    </div>
                    <span className={`badge ${item.status}`}>{item.status}</span>
                  </div>
                  <span className="muted">
                    {item.serviceName} · {formatRupiah(item.priceAtBooking)} ({item.minsAtBooking} mnt)
                  </span>
                  <div className="row">
                    <a
                      className="btn"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={buildWhatsAppUrl(item.cwa, reminderText)}
                    >
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      disabled={updatingId === item.id || item.status === 'selesai'}
                      onClick={() => updateStatus(item.id, 'selesai')}
                    >
                      Selesai
                    </button>
                    <button
                      type="button"
                      className="ghost"
                      disabled={updatingId === item.id || item.status === 'batal'}
                      onClick={() => updateStatus(item.id, 'batal')}
                    >
                      Batal
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ))
      )}

      <p className="muted">
        Pelanggan walk-in atau lewat telepon: klik link booking di atas dan isi atas nama mereka,
        supaya jadwal tetap satu tempat.
      </p>
    </>
  );
}
