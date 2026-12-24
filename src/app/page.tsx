import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect('/admin');
  }

  return (
    <>
      <span className="hero-eyebrow">
        <span className="live-dot" aria-hidden="true" />
        Booking Barbershop Online
      </span>
      <h1>Jadwal barbershop rapi. Tanpa bentrok.</h1>
      <p className="muted">
        Satu link booking untuk barbershop Anda. Pelanggan memilih jam kosong sendiri, Anda melihat
        semua jadwal di satu halaman.
      </p>
      <AuthForm />
    </>
  );
}
