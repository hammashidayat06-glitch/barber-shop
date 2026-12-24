'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Theme = 'dark' | 'light';

export default function Header() {
  const [theme, setTheme] = useState<Theme>('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    setTheme(current);
    setMounted(true);
  }, []);

  function toggleTheme() {
    const next: Theme = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('antricukur-theme', next);
    } catch {
      // Abaikan jika penyimpanan lokal dibatasi
    }
  }

  const isLight = mounted && theme === 'light';

  return (
    <header>
      <div className="header-inner">
        <Link className="brand-link" href="/" aria-label="Beranda AntriCukur">
          <svg viewBox="0 0 230 56" role="img" aria-label="AntriCukur">
            <defs>
              <clipPath id="pole-clip">
                <rect x="3" y="3" width="22" height="50" rx="11" />
              </clipPath>
            </defs>
            <g clipPath="url(#pole-clip)">
              <rect x="3" y="3" width="22" height="50" fill="#f4eadb" />
              <path d="M-4 14L32-4V4L-4 22Z M-4 50L32 32V40L-4 58Z" fill="#c44536" />
              <path d="M-4 32L32 14V22L-4 40Z M-4 68L32 50V58L-4 76Z" fill="#2f5d8a" />
            </g>
            <rect
              x="3"
              y="3"
              width="22"
              height="50"
              rx="11"
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="2.5"
            />
            <text
              x="38"
              y="40"
              fontFamily="var(--font-display), Oswald, Impact, sans-serif"
              fontSize="36"
              fontWeight="600"
              letterSpacing="1"
              fill="var(--color-text)"
            >
              Antri<tspan fill="var(--color-accent)">Cukur</tspan>
            </text>
          </svg>
        </Link>

        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={isLight ? 'Ubah ke mode gelap' : 'Ubah ke mode terang'}
          aria-pressed={isLight}
        >
          {isLight ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          )}
          <span>{isLight ? 'Gelap' : 'Terang'}</span>
        </button>
      </div>
    </header>
  );
}
