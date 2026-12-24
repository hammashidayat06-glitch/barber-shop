'use client';

import { useCallback, useEffect, useState } from 'react';
import { DAYS_SHORT, formatRupiah } from '@/lib/format';
import { useToast } from './ToastContext';

interface ServiceItem {
  id: string;
  name: string;
  price: number;
  mins: number;
  active: boolean;
}

interface BarberItem {
  id: string;
  name: string;
  closedDow: number[];
  active: boolean;
}

type CatalogKind = 'services' | 'barbers';

export default function CatalogTab({ kind }: { kind: CatalogKind }) {
  const isService = kind === 'services';
  const { showToast } = useToast();

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [barbers, setBarbers] = useState<BarberItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Form tambah baru
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newMins, setNewMins] = useState('');
  const [newClosedDow, setNewClosedDow] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Form inline edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editMins, setEditMins] = useState('');
  const [editClosedDow, setEditClosedDow] = useState<number[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/${kind}`);
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal memuat data.');
        return;
      }
      if (isService) {
        setServices(data.services || []);
      } else {
        setBarbers(data.barbers || []);
      }
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }, [kind, isService, showToast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  function toggleDay(days: number[], dayIndex: number): number[] {
    return days.includes(dayIndex)
      ? days.filter(d => d !== dayIndex)
      : [...days, dayIndex].sort((a, b) => a - b);
  }

  async function handleAdd() {
    if (!newName.trim()) {
      return showToast('Isi nama.');
    }
    const payload = isService
      ? { name: newName.trim(), price: Number(newPrice) || 0, mins: Number(newMins) }
      : { name: newName.trim(), closedDow: newClosedDow };

    if (isService && (!('mins' in payload) || !payload.mins || payload.mins < 5)) {
      return showToast('Isi durasi minimal 5 menit.');
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal menambah data.');
        return;
      }
      setNewName('');
      setNewPrice('');
      setNewMins('');
      setNewClosedDow([]);
      showToast(isService ? 'Layanan ditambahkan.' : 'Kapster ditambahkan.');
      loadItems();
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setSubmitting(false);
    }
  }

  function startEditService(item: ServiceItem) {
    setEditingId(item.id);
    setEditName(item.name);
    setEditPrice(String(item.price));
    setEditMins(String(item.mins));
  }

  function startEditBarber(item: BarberItem) {
    setEditingId(item.id);
    setEditName(item.name);
    setEditClosedDow(item.closedDow || []);
  }

  async function handleSaveEdit(id: string) {
    if (!editName.trim()) {
      return showToast('Nama tidak boleh kosong.');
    }

    if (isService) {
      const priceNum = Number(editPrice);
      const minsNum = Number(editMins);
      if (Number.isNaN(priceNum) || priceNum < 0) {
        return showToast('Harga tidak boleh negatif.');
      }
      if (!minsNum || minsNum < 5) {
        return showToast('Durasi minimal 5 menit.');
      }
    }

    const payload = isService
      ? { name: editName.trim(), price: Number(editPrice) || 0, mins: Number(editMins) }
      : { name: editName.trim(), closedDow: editClosedDow };

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/${kind}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal menyimpan perubahan.');
        return;
      }
      setEditingId(null);
      showToast('Perubahan tersimpan.');
      loadItems();
    } catch {
      showToast('Gagal terhubung ke server.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleActive(id: string, currentActive: boolean) {
    try {
      const res = await fetch(`/api/${kind}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !currentActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal mengubah status.');
        return;
      }
      loadItems();
    } catch {
      showToast('Gagal terhubung ke server.');
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Hapus ${isService ? 'layanan' : 'kapster'} "${name}"?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/${kind}/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gagal menghapus data.');
        return;
      }
      showToast('Berhasil dihapus.');
      loadItems();
    } catch {
      showToast('Gagal terhubung ke server.');
    }
  }

  if (loading) {
    return <div className="skeleton skeleton-card" />;
  }

  return (
    <>
      {isService && services.length === 0 && (
        <p className="muted">Belum ada layanan. Tambahkan layanan pertama di bawah ini.</p>
      )}
      {!isService && barbers.length === 0 && (
        <p className="muted">Belum ada kapster. Tambahkan kapster pertama di bawah ini.</p>
      )}
      {isService
        ? services.map(item => (
            <div key={item.id} className="item-card">
              {editingId === item.id ? (
                <>
                  <label>
                    Nama layanan
                    <input value={editName} onChange={e => setEditName(e.target.value)} />
                  </label>
                  <div className="row">
                    <label>
                      Harga (Rp)
                      <input
                        type="number"
                        min={0}
                        value={editPrice}
                        onChange={e => setEditPrice(e.target.value)}
                      />
                    </label>
                    <label>
                      Durasi (menit)
                      <input
                        type="number"
                        min={5}
                        value={editMins}
                        onChange={e => setEditMins(e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="row">
                    <button type="button" onClick={() => handleSaveEdit(item.id)} disabled={savingEdit}>
                      {savingEdit ? 'Menyimpan...' : 'Simpan'}
                    </button>
                    <button type="button" className="ghost" onClick={() => setEditingId(null)} disabled={savingEdit}>
                      Batal
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <b className={item.active ? '' : 'is-inactive'}>{item.name}</b>
                  <br />
                  <span className="muted">
                    {formatRupiah(item.price)}, {item.mins} menit
                  </span>
                  <div className="row">
                    <button type="button" className="ghost" onClick={() => startEditService(item)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => handleToggleActive(item.id, item.active)}
                    >
                      {item.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => handleDelete(item.id, item.name)}
                    >
                      Hapus
                    </button>
                  </div>
                </>
              )}
            </div>
          ))
        : barbers.map(item => (
            <div key={item.id} className="item-card">
              {editingId === item.id ? (
                <>
                  <label>
                    Nama kapster
                    <input value={editName} onChange={e => setEditName(e.target.value)} />
                  </label>
                  <p className="muted" style={{ marginBottom: 4 }}>
                    Hari libur rutin kapster
                  </p>
                  <div className="row">
                    {DAYS_SHORT.map((dayLabel, idx) => (
                      <label key={dayLabel} className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={editClosedDow.includes(idx)}
                          onChange={() => setEditClosedDow(prev => toggleDay(prev, idx))}
                        />
                        {dayLabel}
                      </label>
                    ))}
                  </div>
                  <div className="row">
                    <button type="button" onClick={() => handleSaveEdit(item.id)} disabled={savingEdit}>
                      {savingEdit ? 'Menyimpan...' : 'Simpan'}
                    </button>
                    <button type="button" className="ghost" onClick={() => setEditingId(null)} disabled={savingEdit}>
                      Batal
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <b className={item.active ? '' : 'is-inactive'}>{item.name}</b>
                  {item.closedDow.length > 0 && (
                    <>
                      <br />
                      <span className="muted">
                        Libur rutin: {item.closedDow.map(d => DAYS_SHORT[d]).join(', ')}
                      </span>
                    </>
                  )}
                  <div className="row">
                    <button type="button" className="ghost" onClick={() => startEditBarber(item)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => handleToggleActive(item.id, item.active)}
                    >
                      {item.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => handleDelete(item.id, item.name)}
                    >
                      Hapus
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}

      <div className="card">
        <h3>Tambah {isService ? 'layanan' : 'kapster'}</h3>
        <label>
          Nama
          <input value={newName} onChange={e => setNewName(e.target.value)} disabled={submitting} />
        </label>
        {isService ? (
          <>
            <label>
              Harga (Rp)
              <input
                type="number"
                min={0}
                value={newPrice}
                onChange={e => setNewPrice(e.target.value)}
                disabled={submitting}
              />
            </label>
            <label>
              Durasi (menit)
              <input
                type="number"
                min={5}
                value={newMins}
                onChange={e => setNewMins(e.target.value)}
                disabled={submitting}
              />
            </label>
          </>
        ) : (
          <>
            <p className="muted" style={{ marginBottom: 4 }}>
              Hari libur rutin kapster (opsional)
            </p>
            <div className="row">
              {DAYS_SHORT.map((dayLabel, idx) => (
                <label key={dayLabel} className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={newClosedDow.includes(idx)}
                    onChange={() => setNewClosedDow(prev => toggleDay(prev, idx))}
                  />
                  {dayLabel}
                </label>
              ))}
            </div>
          </>
        )}
        <div className="row">
          <button type="button" onClick={handleAdd} disabled={submitting}>
            {submitting ? 'Menyimpan...' : 'Tambah'}
          </button>
        </div>
      </div>
    </>
  );
}
