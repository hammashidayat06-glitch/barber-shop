export type SupportedTimezone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

const TIMEZONE_OFFSET_HOURS: Record<SupportedTimezone, number> = {
  'Asia/Jakarta': 7,   // WIB (UTC+7)
  'Asia/Makassar': 8,  // WITA (UTC+8)
  'Asia/Jayapura': 9,  // WIT (UTC+9)
};

export const TIMEZONE_OPTIONS: Array<{ value: SupportedTimezone; label: string }> = [
  { value: 'Asia/Jakarta', label: 'WIB — Asia/Jakarta (UTC+7)' },
  { value: 'Asia/Makassar', label: 'WITA — Asia/Makassar (UTC+8)' },
  { value: 'Asia/Jayapura', label: 'WIT — Asia/Jayapura (UTC+9)' },
];

export function normalizeTimezone(tz?: string | null): SupportedTimezone {
  if (tz === 'Asia/Makassar' || tz === 'Asia/Jayapura') {
    return tz;
  }
  return 'Asia/Jakarta';
}

export function getOffsetHours(tz?: string | null): number {
  return TIMEZONE_OFFSET_HOURS[normalizeTimezone(tz)];
}

function padTwo(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Mengonversi YYYY-MM-DD + HH:mm pada zona waktu barbershop menjadi objek Date (UTC).
 */
export function localDateTimeToUtc(dateStr: string, timeStr: string, tz?: string | null): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const offsetHours = getOffsetHours(tz);
  const utcMs = Date.UTC(year, month - 1, day, hour - offsetHours, minute, 0, 0);
  return new Date(utcMs);
}

/**
 * Mengembalikan rentang UTC [startUtc, endUtc) untuk satu hari penuh pada zona waktu barbershop.
 */
export function getDayRangeUtc(dateStr: string, tz?: string | null): { startUtc: Date; endUtc: Date } {
  const startUtc = localDateTimeToUtc(dateStr, '00:00', tz);
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);
  return { startUtc, endUtc };
}

/**
 * Mengembalikan hari dalam minggu (0=Min .. 6=Sab) dari tanggal YYYY-MM-DD secara timezone-safe.
 */
export function getLocalDayOfWeek(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/**
 * Mengembalikan tanggal hari ini (YYYY-MM-DD) dalam zona waktu barbershop.
 */
export function getTodayKeyInTimezone(tz?: string | null): string {
  const offsetMs = getOffsetHours(tz) * 60 * 60 * 1000;
  const shifted = new Date(Date.now() + offsetMs);
  return `${shifted.getUTCFullYear()}-${padTwo(shifted.getUTCMonth() + 1)}-${padTwo(shifted.getUTCDate())}`;
}

/**
 * Menggeser YYYY-MM-DD sejumlah hari tanpa masalah DST.
 */
export function shiftDateKey(dateStr: string, deltaDays: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return `${d.getUTCFullYear()}-${padTwo(d.getUTCMonth() + 1)}-${padTwo(d.getUTCDate())}`;
}

/**
 * Memformat Date (UTC) menjadi jam lokal barbershop "HH.mm".
 */
export function formatTimeInTimezone(dateInput: Date | string, tz?: string | null): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const offsetMs = getOffsetHours(tz) * 60 * 60 * 1000;
  const shifted = new Date(date.getTime() + offsetMs);
  return `${padTwo(shifted.getUTCHours())}.${padTwo(shifted.getUTCMinutes())}`;
}

/**
 * Memformat Date (UTC) menjadi tanggal Indonesia ("Senin, 22 Desember") sesuai zona waktu barbershop.
 */
export function formatFullDateInTimezone(dateInput: Date | string, tz?: string | null): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return date.toLocaleDateString('id-ID', {
    timeZone: normalizeTimezone(tz),
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/**
 * Mengembalikan YYYY-MM-DD dari Date (UTC) pada zona waktu barbershop.
 */
export function toDateKeyInTimezone(dateInput: Date | string, tz?: string | null): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const offsetMs = getOffsetHours(tz) * 60 * 60 * 1000;
  const shifted = new Date(date.getTime() + offsetMs);
  return `${shifted.getUTCFullYear()}-${padTwo(shifted.getUTCMonth() + 1)}-${padTwo(shifted.getUTCDate())}`;
}
