export const MS_PER_MINUTE = 60 * 1000;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;
export const SLOT_INTERVAL_MS = 30 * MS_PER_MINUTE;

export const MAX_QTY_PER_SERVICE = 5;
export const MAX_TOTAL_SERVICE_ITEMS = 10;

export const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

export const DEFAULT_SERVICES = [
  { name: 'Potong rambut', price: 35000, mins: 30 },
  { name: 'Cukur jenggot', price: 20000, mins: 20 },
  { name: 'Creambath', price: 60000, mins: 45 },
  { name: 'Cat rambut', price: 120000, mins: 90 },
] as const;

export function formatRupiah(amount: number): string {
  return 'Rp' + Number(amount).toLocaleString('id-ID');
}

export function formatServiceSummary(
  items: Array<{ serviceName: string; quantity: number }>
): string {
  return items
    .map(item => (item.quantity > 1 ? `${item.quantity}× ${item.serviceName}` : item.serviceName))
    .join(' + ');
}

export function buildWhatsAppUrl(phone: string | null | undefined, text: string): string {
  const normalized = String(phone || '')
    .replace(/\D/g, '')
    .replace(/^0/, '62');
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function extractLast4Digits(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.slice(-4);
}

/**
 * Menghasilkan kode booking acak 8 karakter tanpa karakter ambigu (O/0/I/1/L).
 */
export function generateBookingCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}
