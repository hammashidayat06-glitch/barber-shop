export default function BookingLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat halaman booking">
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
    </div>
  );
}
