'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  buildWhatsAppUrl,
  formatRupiah,
  formatServiceSummary,
  MAX_QTY_PER_SERVICE,
  MAX_TOTAL_SERVICE_ITEMS,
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

interface ConfirmedBookingItem {
  serviceId: string;
  serviceName: string;
  unitPrice: number;
  unitMins: number;
  quantity: number;
}

export default function BookingFlow({ shop }: { shop: PublicShopData }) {
  const { showToast } = useToast();

  const todayKey = useMemo(() => getTodayKeyInTimezone(shop.timezone), [shop.timezone]);
  const maxDateKey = useMemo(() => shiftDateKey(todayKey, shop.aheadD), [todayKey, shop.aheadD]);

  const [serviceQuantities, setServiceQuantities] = useState<Record<string, number>>({});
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
    priceAtBooking: number;
    minsAtBooking: number;
    items: ConfirmedBookingItem[];
    startAtIso: string;
    customerName: string;
  } | null>(null);

  const selectedItems = useMemo<ConfirmedBookingItem[]>(() => {
    return shop.services
      .map(svc => {
        const quantity = serviceQuantities[svc.id] || 0;
        if (quantity <= 0) return null;
        return {
          serviceId: svc.id,
          serviceName: svc.name,
          unitPrice: svc.price,
          unitMins: svc.mins,
          quantity,
        };
      })
      .filter((item): item is ConfirmedBookingItem => item !== null);
  }, [shop.services, serviceQuantities]);

  const totalQty = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.quantity, 0),
    [selectedItems]
  );

  const totalPrice = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [selectedItems]
  );

  const totalMins = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.unitMins * item.quantity, 0),
    [selectedItems]
  );

  function updateServiceQty(serviceId: string, delta: number) {
    setServiceQuantities(prev => {
      const currentQty = prev[serviceId] || 0;
      const nextQty = currentQty + delta;

      if (nextQty < 0 || nextQty > MAX_QTY_PER_SERVICE) {
        return prev;
      }

      const currentTotal = Object.values(prev).reduce((sum, qty) => sum + qty, 0);
      if (delta > 0 && currentTotal >= MAX_TOTAL_SERVICE_ITEMS) {
        showToast(`Maksimal ${MAX_TOTAL_SERVICE_ITEMS} total layanan dalam satu booking.`);
        return prev;
      }

      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[serviceId];
        return copy;
      }

      return { ...prev, [serviceId]: nextQty };
    });
    setSelectedSlot(null);
  }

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

  // Hanya fetch ulang jadwal sibuk saat tanggal berubah (bukan setiap ubah layanan)
  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    loadBusy(date, controller.signal);
    return () => controller.abort();
  }, [date, loadBusy]);

  const availableSlots = useMemo<SelectedSlot[] | null>(() => {
    if (selectedItems.length === 0 || !date) return null;

    const dow = getLocalDayOfWeek(date);
    if (shop.closedDow.includes(dow)) return [];

    const openUtc = localDateTimeToUtc(date, shop.openT, shop.timezone);
    const closeUtc = localDateTimeToUtc(date, shop.closeT, shop.timezone);

    const candidateBarbers = (
      barberId === 'any' ? shop.barbers : shop.barbers.filter(b => b.id === barberId)
    ).filter(b => !(b.closedDow || []).includes(dow));

    if (candidateBarbers.length === 0) return [];

    const durationMs = totalMins * MS_PER_MINUTE;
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
  }, [selectedItems.length, totalMins, date, barberId, shop, busySlots]);

  async function handleSubmit() {
    const normalizedPhone = customerPhone.replace(/[\s-]/g, '');
    const trimmedName = customerName.trim();

    if (selectedItems.length === 0 || !selectedSlot) {
      return showToast('Pilih minimal 1 layanan, tanggal, dan jam.');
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
          items: selectedItems.map(item => ({
            serviceId: item.serviceId,
            quantity: item.quantity,
          })),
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
        serviceName: data.booking?.serviceName || formatServiceSummary(selectedItems),
        priceAtBooking: data.booking?.priceAtBooking ?? totalPrice,
        minsAtBooking: data.booking?.minsAtBooking ?? totalMins,
        items: data.booking?.items || selectedItems,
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
    const confirmText = `Halo, saya ${confirmed.customerName} sudah booking ${confirmed.serviceName} pada ${tglStr} jam ${jamStr} (total ${formatRupiah(confirmed.priceAtBooking)}, ${confirmed.minsAtBooking} menit). Kode booking ${confirmed.code}.`;

    return (
      <>
        <h2>Booking berhasil</h2>
        <div className="card">
          <b>{shop.name}</b>
          <ul className="item-breakdown">
            {confirmed.items.map(item => (
              <li key={item.serviceId}>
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
          <div className="booking-summary-total">
            <span>Total ({confirmed.minsAtBooking} menit)</span>
            <span>{formatRupiah(confirmed.priceAtBooking)}</span>
          </div>
          <p className="muted" style={{ margin: '10px 0 0' }}>
            {tglStr}, jam {jamStr}
            <br />
            Kode booking: <b style={{ color: 'var(--color-text)' }}>{confirmed.code}</b>
          </p>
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
        Booking online. Tambah satu atau beberapa layanan, pilih kapster, lalu pilih jam kosong.
      </p>

      <h3 className="step-heading">
        <span className="step-num">1</span> Layanan
      </h3>
      {shop.services.map(svc => {
        const qty = serviceQuantities[svc.id] || 0;
        const isSelected = qty > 0;
        const disableAdd =
          submitting || qty >= MAX_QTY_PER_SERVICE || totalQty >= MAX_TOTAL_SERVICE_ITEMS;

        return (
          <div
            key={svc.id}
            className={`service-picker-card ${isSelected ? 'is-active' : ''}`}
          >
            <div className="service-picker-info">
              <b>{svc.name}</b>
              <span className="service-picker-meta">
                {formatRupiah(svc.price)}, {svc.mins} menit
              </span>
              {qty >= 2 && (
                <span className="service-subtotal">
                  {qty}× = {formatRupiah(svc.price * qty)} · {svc.mins * qty} mnt
                </span>
              )}
            </div>
            <div className="qty-stepper" aria-label={`Jumlah ${svc.name}`}>
              <button
                type="button"
                className="ghost qty-btn"
                aria-label={`Kurangi ${svc.name}`}
                disabled={submitting || qty === 0}
                onClick={() => updateServiceQty(svc.id, -1)}
              >
                −
              </button>
              <span className="qty-value" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                className="qty-btn"
                aria-label={`Tambah ${svc.name}`}
                disabled={disableAdd}
                onClick={() => updateServiceQty(svc.id, 1)}
              >
                +
              </button>
            </div>
          </div>
        );
      })}

      {selectedItems.length > 0 && (
        <div className="booking-summary" aria-live="polite">
          <div className="booking-summary-head">
            <span>Layanan dipilih</span>
            <span>{totalQty} layanan</span>
          </div>
          <ul className="item-breakdown">
            {selectedItems.map(item => (
              <li key={item.serviceId}>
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
          <div className="booking-summary-total">
            <span>Total ({totalMins} menit)</span>
            <span>{formatRupiah(totalPrice)}</span>
          </div>
        </div>
      )}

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

      {selectedItems.length === 0 && date && (
        <p className="muted">Pilih minimal 1 layanan dulu.</p>
      )}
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
          <p className="muted">
            Tidak ada jam kosong di tanggal ini untuk durasi {totalMins} menit. Coba tanggal lain
            atau kurangi layanan.
          </p>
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
        {submitting
          ? 'Memproses booking...'
          : selectedItems.length > 0
            ? `Booking sekarang · ${formatRupiah(totalPrice)}`
            : 'Booking sekarang'}
      </button>
    </>
  );
}
