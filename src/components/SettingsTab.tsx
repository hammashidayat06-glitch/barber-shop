'use client';

import { useCallback, useEffect, useState } from 'react';
import { DAYS_SHORT } from '@/lib/format';
import {
  formatFullDateInTimezone,
  formatTimeInTimezone,
  TIMEZONE_OPTIONS,
} from '@/lib/timezone';
import type { ShopDto } from './AdminDashboard';
import { useToast } from './ToastContext';

interface ActiveBarber {
  id: string;
  name: string;
  active: boolean;
}

interface BlockItem {
  id: string;
  startAt: string;
  endAt: string;
  barber: { id: string; name: string };
}

interface ConflictSummary {
  id: string;
  cname: string;
  serviceName: string;
  time: string;
}

export default function SettingsTab({
  shop,
  onShopUpdated,
}: {
  shop: ShopDto;
  onShopUpdated: (updated: ShopDto) => void;
}) {
  const { showToast } = useToast();

  // Shop settings form
  const [name, setName] = useState(shop.name);
  const [wa, setWa] = useState(shop.wa);
  const [timezone, setTimezone] = useState(shop.timezone || 'Asia/Jakarta');
  const [openT, setOpenT] = useState(shop.openT.slice(0, 5));
  const [closeT, setCloseT] = useState(shop.closeT.slice(0, 5));
  const [closedDow, setClosedDow] = useState<number[]>(shop.closedDow || []);
  const [cancelH, setCancelH] = useState(String(shop.cancelH));
  const [aheadD, setAheadD] = useState(String(shop.aheadD));
  const [savingShop, setSavingShop] = useState(false);

  // Barbers & blocks
  const [barbers, setBarbers] = useState<ActiveBarber[]>([]);
  const [blocks, setBlocks] = useState<BlockItem[]>([]);
  const [blockBarberId, setBlockBarberId] = useState('');
  const [blockDate, setBlockDate] = useState('');
  const [blockFrom, setBlockFrom] = useState('09:00');
  const [blockTo, setBlockTo] = useState('20:00');
  const [conflicts, setConflicts] = useState<ConflictSummary[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [barbersRes, blocksRes] = await Promise.all([
        fetch('/api/barbers'),
        fetch('/api/blocks'),
      ]);
      const barbersData = await barbersRes.json();
      const blocksData = await blocksRes.json();

      const activeList: ActiveBarber[] = (barbersData.barbers || []).filter(
        (b: ActiveBarber) => b.active
      );
      setBarbers(activeList);
      setBlockBarberId(prev =>
        activeList.some(b => b.id === prev) ? prev : activeList[0]?.id || ''
      );
      setBlocks(blocksData.blocks || []);
    } catch {
      showToast('Gagal memuat data pengaturan.');
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function toggleDay(dayIndex: number) {
    setClosedDow(prev =>
      prev.includes(dayIndex) ? prev.filter(d => d !== dayIndex) : [...prev, dayIndex].sort((a, b) => a - b)
    );
  }

  async function handleSaveSettings() {
    setSavingShop(true);
    try {
      const res = await fetch('/api/shop', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim() || shop.name,
          wa: wa.trim(),
          timezone,
          openT,
          closeT,
          closedDow,
          cancelH: Number(cancelH),
          aheadD: Number(aheadD) || 14,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal menyimpan pengaturan.');
        return;
      }
      onShopUpdated(data.shop);
      showToast('Tersimpan.');
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setSavingShop(false);
    }
  }

  async function handleCreateBlock(force = false) {
    if (!blockDate || !blockBarberId) {
      return showToast('Pilih kapster dan tanggal.');
    }
    try {
      const res = await fetch('/api/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          barberId: blockBarberId,
          date: blockDate,
          fromTime: blockFrom,
          toTime: blockTo,
          force,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === 'BLOCK_BOOKING_CONFLICT') {
        setConflicts(data.conflicts || []);
        showToast(data.error);
        return;
      }
      if (!res.ok) {
        showToast(data.error || 'Gagal menutup slot.');
        return;
      }
      setConflicts([]);
      showToast('Slot berhasil ditutup.');
      loadData();
    } catch {
      showToast('Gagal terhubung ke server.');
    }
  }

  async function handleDeleteBlock(id: string) {
    try {
      const res = await fetch(`/api/blocks/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal membuka slot.');
        return;
      }
      loadData();
    } catch {
      showToast('Gagal terhubung ke server.');
    }
  }

  return (
    <>
      <div className="card">
        <h3>Pengaturan</h3>
        <label>
          Nama barbershop
          <input value={name} onChange={e => setName(e.target.value)} />
        </label>
        <label>
          WhatsApp
          <input value={wa} onChange={e => setWa(e.target.value)} />
        </label>
        <label>
          Zona waktu
          <select value={timezone} onChange={e => setTimezone(e.target.value)}>
            {TIMEZONE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <label>
            Buka
            <input type="time" value={openT} onChange={e => setOpenT(e.target.value)} />
          </label>
          <label>
            Tutup
            <input type="time" value={closeT} onChange={e => setCloseT(e.target.value)} />
          </label>
        </div>
        <p className="muted" style={{ marginBottom: 4 }}>
          Hari libur barbershop
        </p>
        <div className="row">
          {DAYS_SHORT.map((dayLabel, idx) => (
            <label key={dayLabel} className="checkbox-label">
              <input
                type="checkbox"
                checked={closedDow.includes(idx)}
                onChange={() => toggleDay(idx)}
              />
              {dayLabel}
            </label>
          ))}
        </div>
        <label>
          Batas pembatalan (jam sebelum jadwal)
          <input
            type="number"
            min={0}
            value={cancelH}
            onChange={e => setCancelH(e.target.value)}
          />
        </label>
        <label>
          Booking maksimal (hari ke depan)
          <input
            type="number"
            min={1}
            value={aheadD}
            onChange={e => setAheadD(e.target.value)}
          />
        </label>
        <button type="button" onClick={handleSaveSettings} disabled={savingShop}>
          {savingShop ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>

      <div className="card">
        <h3>Tutup slot atau libur kapster</h3>
        <label>
          Kapster
          <select
            value={blockBarberId}
            onChange={e => setBlockBarberId(e.target.value)}
            disabled={barbers.length === 0}
          >
            {barbers.length === 0 ? (
              <option value="">Belum ada kapster aktif</option>
            ) : (
              barbers.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))
            )}
          </select>
        </label>
        <label>
          Tanggal
          <input
            type="date"
            value={blockDate}
            onChange={e => {
              setBlockDate(e.target.value);
              setConflicts([]);
            }}
          />
        </label>
        <div className="row">
          <label>
            Dari
            <input type="time" value={blockFrom} onChange={e => setBlockFrom(e.target.value)} />
          </label>
          <label>
            Sampai
            <input type="time" value={blockTo} onChange={e => setBlockTo(e.target.value)} />
          </label>
        </div>
        <div className="row">
          <button type="button" onClick={() => handleCreateBlock(false)}>
            Tutup slot
          </button>
        </div>

        {conflicts.length > 0 && (
          <div className="alert-warning">
            <b>Peringatan:</b> Sudah ada booking berstatus <b>menunggu</b> pada jam tersebut:
            <ul style={{ margin: '8px 0', paddingLeft: 18 }}>
              {conflicts.map(c => (
                <li key={c.id}>
                  {c.time} — {c.cname} ({c.serviceName})
                </li>
              ))}
            </ul>
            <div className="row">
              <button type="button" className="danger" onClick={() => handleCreateBlock(true)}>
                Tetap tutup slot
              </button>
              <button type="button" className="ghost" onClick={() => setConflicts([])}>
                Batal
              </button>
            </div>
          </div>
        )}
      </div>

      {blocks.map(block => (
        <div key={block.id} className="item-card">
          <b>{block.barber?.name || 'Kapster'}</b>
          <br />
          <span className="muted">
            {formatFullDateInTimezone(block.startAt, shop.timezone)},{' '}
            {formatTimeInTimezone(block.startAt, shop.timezone)} sampai{' '}
            {formatTimeInTimezone(block.endAt, shop.timezone)}
          </span>
          <div className="row">
            <button
              type="button"
              className="ghost"
              onClick={() => handleDeleteBlock(block.id)}
            >
              Buka lagi
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
