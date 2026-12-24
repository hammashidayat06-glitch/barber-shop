'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  buildWhatsAppUrl,
  formatRupiah,
  MS_PER_MINUTE,
  SLOT_INTERVAL_MS,
} from '@/lib/format';
import {
  formatFullDateInTimezone,
  formatTimeInTimezone,
  getLocalDayOfWeek,
  getTodayKeyInTimezone,
  localDateTimeToUtc,
  shiftDateKey,
} from '@/lib/timezone';
import { useToast } from './ToastContext';

export interface PublicShopData {
  id: string;
  name: string;
  slug: string;
  wa: string;
  timezone: string;
  openT: string;
  closeT: string;
  closedDow: number[];
  cancelH: number;
  aheadD: number;
  services: Array<{ id: string; name: string; price: number; mins: number }>;
  barbers: Array<{ id: string; name: string; closedDow: number[] }>;
}

interface BusyRange {
  barberId: string;
  startAt: string;
  endAt: string;
}

interface SelectedSlot {
  timeMs: number;
  barberId: string;
}

export default function BookingFlow({ shop }: { shop: PublicShopData }) {
  const { showToast } = useToast();

  const todayKey = useMemo(() => getTodayKeyInTimezone(shop.timezone), [shop.timezone]);
  const maxDateKey = useMemo(() => shiftDateKey(todayKey, shop.aheadD), [todayKey, shop.aheadD]);

  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);
  const [barberId, setBarberId] = useState<string>('any');
  const [date, setDate] = useState<string>('');
  const [busySlots, setBusySlots] = useState<BusyRange[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    code: string;
    serviceName: string;
    startAtIso: string;
    customerName: string;
  } | null>(null);

  const selectedService = useMemo(
    () => shop.services.find(s => s.id === selectedServiceId) || null,
    [shop.services, selectedServiceId]
  );

  const loadBusy = useCallback(
    async (targetDate: string, signal?: AbortSignal) => {
      if (!targetDate) return;
      setLoadingSlots(true);
      setSelectedSlot(null);
      try {
        const res = await fetch(
          `/api/public/shops/${encodeURIComponent(shop.slug)}/busy?date=${encodeURIComponent(targetDate)}`,
          { signal }
        );
        const data = await res.json();
        if (signal?.aborted) return;
        if (!res.ok) {
          showToast(data.error || 'Gagal memuat jadwal kosong.');
          setBusySlots([]);
          return;
        }
        setBusySlots(data.busy || []);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        showToast('Gagal memuat jadwal kosong. Coba lagi.');
      } finally {
        if (!signal?.aborted) {
          setLoadingSlots(false);
        }
      }
    },
    [shop.slug, showToast]
  );

  // Hanya fetch ulang jadwal sibuk saat tanggal berubah (bukan setiap ganti layanan)
  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    loadBusy(date, controller.signal);
    return () => controller.abort();
  }, [date, loadBusy]);

  const availableSlots = useMemo<SelectedSlot[] | null>(() => {
    if (!selectedService || !date) return null;

    const dow = getLocalDayOfWeek(date);
    if (shop.closedDow.includes(dow)) return [];

    const openUtc = localDateTimeToUtc(date, shop.openT, shop.timezone);
    const closeUtc = localDateTimeToUtc(date, shop.closeT, shop.timezone);

    const candidateBarbers = (
      barberId === 'any' ? shop.barbers : shop.barbers.filter(b => b.id === barberId)
    ).filter(b => !(b.closedDow || []).includes(dow));

    if (candidateBarbers.length === 0) return [];

    const durationMs = selectedService.mins * MS_PER_MINUTE;
    const nowMs = Date.now();
    const out: SelectedSlot[] = [];

    for (let t = openUtc.getTime(); t + durationMs <= closeUtc.getTime(); t += SLOT_INTERVAL_MS) {
      if (t <= nowMs) continue;

      const freeBarber = candidateBarbers.find(
        barber =>
          !busySlots.some(
            busy =>
              busy.barberId === barber.id &&
              new Date(busy.startAt).getTime() < t + durationMs &&
              new Date(busy.endAt).getTime() > t
          )
      );

      if (freeBarber) {
        out.push({ timeMs: t, barberId: freeBarber.id });
      }
    }

    return out;
  }, [selectedService, date, barberId, shop, busySlots]);

  async function handleSubmit() {
    const normalizedPhone = customerPhone.replace(/[\s-]/g, '');
    const trimmedName = customerName.trim();

    if (!selectedService || !selectedSlot) {
      return showToast('Pilih layanan, tanggal, dan jam.');
    }
    if (trimmedName.length < 2) {
      return showToast('Isi nama Anda.');
    }
    if (!/^(\+62|62|0)8\d{7,12}$/.test(normalizedPhone)) {
      return showToast('Nomor WhatsApp belum benar. Contoh: 08123456789');
    }

    setSubmitting(true);
    try {
      const startAtIso = new Date(selectedSlot.timeMs).toISOString();
      const res = await fetch('/api/public/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopSlug: shop.slug,
          barberId: selectedSlot.barberId,
          serviceId: selectedService.id,
          cname: trimmedName,
          cwa: normalizedPhone,
          startAt: startAtIso,
          website: honeypot,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || 'Booking gagal. Coba lagi.');
        if (res.status === 409) {
          loadBusy(date);
        }
        return;
      }

      setConfirmed({
        code: data.code,
        serviceName: selectedService.name,
        startAtIso,
        customerName: trimmedName,
      });
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    const tglStr = formatFullDateInTimezone(confirmed.startAtIso, shop.timezone);
    const jamStr = formatTimeInTimezone(confirmed.startAtIso, shop.timezone);
    const confirmText = `Halo, saya ${confirmed.customerName} sudah booking ${confirmed.serviceName} pada ${tglStr} jam ${jamStr}. Kode booking ${confirmed.code}.`;

    return (
      <>
        <h2>Booking berhasil</h2>
        <div className="card">
          <b>{shop.name}</b>
          <br />
          {confirmed.serviceName}
          <br />
          {tglStr}, jam {jamStr}
          <br />
          Kode booking: <b>{confirmed.code}</b>
        </div>
        <p className="muted">Simpan kode ini untuk melihat atau membatalkan booking.</p>
        <div className="row">
          <a
            className="btn"
            target="_blank"
            rel="noopener noreferrer"
            href={buildWhatsAppUrl(shop.wa, confirmText)}
          >
            Kirim ke WhatsApp barbershop
          </a>
          <Link className="btn" href={`/c/${encodeURIComponent(confirmed.code)}`}>
            Lihat booking
          </Link>
        </div>
      </>
    );
  }

  if (shop.services.length === 0 || shop.barbers.length === 0) {
    return (
      <>
        <h2>{shop.name}</h2>
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            Barbershop ini belum membuka layanan atau kapster aktif untuk booking online saat ini.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <h2>{shop.name}</h2>
      <p className="muted">
        Booking online. Pilih layanan, kapster, lalu jam yang masih kosong.
      </p>

      <h3 className="step-heading">
        <span className="step-num">1</span> Layanan
      </h3>
      {shop.services.map(svc => (
        <button
          key={svc.id}
          type="button"
          className={`option-btn ${selectedServiceId === svc.id ? 'is-active' : ''}`}
          onClick={() => {
            setSelectedServiceId(svc.id);
            setSelectedSlot(null);
          }}
        >
          <b>{svc.name}</b>
          <br />
          <span className="muted">
            {formatRupiah(svc.price)}, {svc.mins} menit
          </span>
        </button>
      ))}

      <h3 className="step-heading">
        <span className="step-num">2</span> Kapster
      </h3>
      <select
        aria-label="Kapster"
        value={barberId}
        onChange={e => {
          setBarberId(e.target.value);
          setSelectedSlot(null);
        }}
      >
        <option value="any">Siapa saja</option>
        {shop.barbers.map(b => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>

      <h3 className="step-heading">
        <span className="step-num">3</span> Tanggal dan jam
      </h3>
      <input
        type="date"
        aria-label="Tanggal"
        min={todayKey}
        max={maxDateKey}
        value={date}
        onChange={e => setDate(e.target.value)}
      />

      {!selectedService && date && <p className="muted">Pilih layanan dulu.</p>}
      {loadingSlots && <p className="muted">Memuat jam kosong...</p>}
      {!loadingSlots && availableSlots && (
        availableSlots.length > 0 ? (
          <div className="slots">
            {availableSlots.map(slot => (
              <button
                key={slot.timeMs}
                type="button"
                className={`ghost ${selectedSlot?.timeMs === slot.timeMs ? 'is-active' : ''}`}
                onClick={() => setSelectedSlot(slot)}
              >
                {formatTimeInTimezone(new Date(slot.timeMs), shop.timezone)}
              </button>
            ))}
          </div>
        ) : (
          <p className="muted">Tidak ada jam kosong di tanggal ini. Coba tanggal lain.</p>
        )
      )}

      <h3 className="step-heading">
        <span className="step-num">4</span> Data Anda
      </h3>
      {/* Honeypot anti-bot */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="hp-field"
        value={honeypot}
        onChange={e => setHoneypot(e.target.value)}
      />
      <label>
        Nama
        <input
          autoComplete="name"
          value={customerName}
          onChange={e => setCustomerName(e.target.value)}
          disabled={submitting}
        />
      </label>
      <label>
        Nomor WhatsApp
        <input
          inputMode="tel"
          autoComplete="tel"
          placeholder="08123456789"
          value={customerPhone}
          onChange={e => setCustomerPhone(e.target.value)}
          disabled={submitting}
        />
      </label>
      <button type="button" onClick={handleSubmit} disabled={submitting}>
        {submitting ? 'Memproses booking...' : 'Booking sekarang'}
      </button>
    </>
  );
}
