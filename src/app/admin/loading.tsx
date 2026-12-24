export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Memuat dashboard">
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-card" />
      <div className="skeleton skeleton-card" />
    </div>
  );
}
