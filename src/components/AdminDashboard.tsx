'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from './ToastContext';
import ScheduleTab from './ScheduleTab';
import CatalogTab from './CatalogTab';
import SettingsTab from './SettingsTab';

export interface ShopDto {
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
}

type TabKey = 'jadwal' | 'layanan' | 'kapster' | 'atur';

const ADMIN_TABS: Array<[TabKey, string]> = [
  ['jadwal', 'Jadwal'],
  ['layanan', 'Layanan'],
  ['kapster', 'Kapster'],
  ['atur', 'Pengaturan'],
];

export default function AdminDashboard({ initialShop }: { initialShop: ShopDto }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [shop, setShop] = useState<ShopDto>(initialShop);
  const [activeTab, setActiveTab] = useState<TabKey>('jadwal');
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const bookingPath = `/b/${encodeURIComponent(shop.slug)}`;
  const bookingLink = origin ? `${origin}${bookingPath}` : bookingPath;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(bookingLink);
      showToast('Link disalin.');
    } catch {
      showToast('Gagal menyalin link. Salin secara manual dari teks di atas.');
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  return (
    <>
      <h2>{shop.name}</h2>
      <p className="muted">
        Link booking untuk pelanggan:
        <a
          className="link-box"
          href={bookingPath}
          target="_blank"
          rel="noopener noreferrer"
        >
          {bookingLink}
        </a>
      </p>

      <div className="row">
        <button type="button" className="ghost" onClick={handleCopyLink}>
          Salin link
        </button>
        <button type="button" className="ghost" onClick={handleLogout}>
          Keluar
        </button>
      </div>

      <div className="tabs" role="tablist">
        {ADMIN_TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            className={activeTab === key ? 'is-active' : ''}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div key={activeTab} className="tab-panel">
        {activeTab === 'jadwal' && <ScheduleTab shop={shop} />}
        {activeTab === 'layanan' && <CatalogTab kind="services" />}
        {activeTab === 'kapster' && <CatalogTab kind="barbers" />}
        {activeTab === 'atur' && (
          <SettingsTab shop={shop} onShopUpdated={updated => setShop(updated)} />
        )}
      </div>
    </>
  );
}
