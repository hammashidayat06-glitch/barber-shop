import { z } from 'zod';
import { MAX_QTY_PER_SERVICE, MAX_TOTAL_SERVICE_ITEMS } from './format';

export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const WA_REGEX = /^(\+62|62|0)8\d{7,12}$/;
export const VALID_TIMEZONES = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'] as const;

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(6, 'Password minimal 6 karakter.').max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
  password: z.string().min(1, 'Isi password terlebih dahulu.').max(100),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Token reset tidak valid.'),
  password: z.string().min(6, 'Password baru minimal 6 karakter.').max(100),
});

export const createShopSchema = z.object({
  name: z.string().trim().min(2, 'Nama barbershop minimal 2 karakter.').max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .transform(v => v.replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, ''))
    .refine(v => SLUG_REGEX.test(v), 'Alamat link hanya boleh huruf kecil, angka, dan tanda hubung.'),
  wa: z.string().trim().max(25).optional().default(''),
  timezone: z.enum(VALID_TIMEZONES).optional().default('Asia/Jakarta'),
});

export const updateShopSchema = z.object({
  name: z.string().trim().min(2, 'Nama barbershop minimal 2 karakter.').max(80),
  wa: z.string().trim().max(25).default(''),
  timezone: z.enum(VALID_TIMEZONES).default('Asia/Jakarta'),
  openT: z.string().regex(TIME_REGEX, 'Format jam buka harus HH:mm.'),
  closeT: z.string().regex(TIME_REGEX, 'Format jam tutup harus HH:mm.'),
  closedDow: z.array(z.number().int().min(0).max(6)).default([]),
  cancelH: z.number().int().min(0).max(168),
  aheadD: z.number().int().min(1).max(90),
}).refine(data => data.closeT > data.openT, {
  message: 'Jam tutup harus setelah jam buka.',
  path: ['closeT'],
});

export const createServiceSchema = z.object({
  name: z.string().trim().min(1, 'Nama layanan wajib diisi.').max(80),
  price: z.number().int().min(0, 'Harga tidak boleh negatif.').max(100_000_000),
  mins: z.number().int().min(5, 'Durasi minimal 5 menit.').max(480),
});

export const updateServiceSchema = z.object({
  name: z.string().trim().min(1, 'Nama layanan wajib diisi.').max(80).optional(),
  price: z.number().int().min(0, 'Harga tidak boleh negatif.').max(100_000_000).optional(),
  mins: z.number().int().min(5, 'Durasi minimal 5 menit.').max(480).optional(),
  active: z.boolean().optional(),
});

export const createBarberSchema = z.object({
  name: z.string().trim().min(1, 'Nama kapster wajib diisi.').max(80),
  closedDow: z.array(z.number().int().min(0).max(6)).optional().default([]),
});

export const updateBarberSchema = z.object({
  name: z.string().trim().min(1, 'Nama kapster wajib diisi.').max(80).optional(),
  closedDow: z.array(z.number().int().min(0).max(6)).optional(),
  active: z.boolean().optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(['selesai', 'batal']),
});

export const createBlockSchema = z.object({
  barberId: z.string().min(1, 'Pilih kapster.'),
  date: z.string().regex(DATE_KEY_REGEX, 'Pilih tanggal yang valid.'),
  fromTime: z.string().regex(TIME_REGEX, 'Format jam mulai harus HH:mm.'),
  toTime: z.string().regex(TIME_REGEX, 'Format jam selesai harus HH:mm.'),
  force: z.boolean().optional().default(false),
}).refine(data => data.toTime > data.fromTime, {
  message: 'Jam sampai harus setelah jam dari.',
  path: ['toTime'],
});

export const bookingItemInputSchema = z.object({
  serviceId: z.string().trim().min(1, 'Layanan tidak valid.'),
  quantity: z
    .number()
    .int('Jumlah layanan harus berupa bilangan bulat.')
    .min(1, 'Jumlah layanan minimal 1.')
    .max(MAX_QTY_PER_SERVICE, `Maksimal ${MAX_QTY_PER_SERVICE} per layanan.`),
});

export const createPublicBookingSchema = z.object({
  shopSlug: z.string().trim().min(1),
  barberId: z.string().trim().min(1),
  items: z
    .array(bookingItemInputSchema)
    .min(1, 'Pilih minimal 1 layanan.')
    .max(20, 'Terlalu banyak jenis layanan.')
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      let totalQty = 0;
      for (const item of items) {
        if (seen.has(item.serviceId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Terdapat layanan duplikat dalam permintaan.',
          });
          return;
        }
        seen.add(item.serviceId);
        totalQty += item.quantity;
      }
      if (totalQty > MAX_TOTAL_SERVICE_ITEMS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Maksimal ${MAX_TOTAL_SERVICE_ITEMS} total layanan dalam satu booking.`,
        });
      }
    }),
  cname: z.string().trim().min(2, 'Isi nama Anda (minimal 2 karakter).').max(80),
  cwa: z
    .string()
    .transform(v => v.replace(/[\s-]/g, ''))
    .refine(v => WA_REGEX.test(v), 'Nomor WhatsApp belum benar. Contoh: 08123456789'),
  startAt: z.string().datetime({ message: 'Format waktu booking tidak valid.' }),
  website: z.string().max(0, 'Permintaan ditolak.').optional(),
});

export const cancelBookingSchema = z.object({
  last4Wa: z.string().trim().regex(/^\d{4}$/, 'Masukkan 4 digit terakhir nomor WhatsApp Anda.'),
});

export function formatZodError(error: z.ZodError): string {
  return error.issues[0]?.message || 'Data yang dikirim tidak valid.';
}
