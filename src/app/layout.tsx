import type { Metadata } from 'next';
import { Oswald, Plus_Jakarta_Sans } from 'next/font/google';
import Header from '@/components/Header';
import { ToastProvider } from '@/components/ToastContext';
import './globals.css';

const oswald = Oswald({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'AntriCukur — Booking Barbershop Online',
  description:
    'Satu link booking untuk barbershop Anda. Pelanggan memilih jam kosong sendiri, Anda melihat semua jadwal rapi tanpa bentrok.',
};

const EARLY_THEME_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem('antricukur-theme');
    var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    var theme = (saved === 'light' || saved === 'dark') ? saved : (prefersLight ? 'light' : 'dark');
    document.documentElement.dataset.theme = theme;
  } catch (e) {
    document.documentElement.dataset.theme = 'dark';
  }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${oswald.variable} ${plusJakarta.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: EARLY_THEME_SCRIPT }} />
      </head>
      <body>
        <ToastProvider>
          <Header />
          <main className="container">{children}</main>
        </ToastProvider>
      </body>
    </html>
  );
}
