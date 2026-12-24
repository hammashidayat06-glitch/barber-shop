export default function BookingStatusLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat status booking">
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-card" />
    </div>
  );
}
