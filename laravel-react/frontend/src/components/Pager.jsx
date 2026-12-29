// Navigasi halaman untuk daftar yang memakai pagination backend (meta dari respons API).
export default function Pager({ meta, onPage }) {
  if (!meta || meta.last_page <= 1) return null;
  return (
    <div className="row between wrap" style={{ marginTop: 10 }}>
      <button className="btn ghost small" disabled={meta.current_page <= 1} onClick={() => onPage(meta.current_page - 1)}>
        ← Sebelumnya
      </button>
      <span className="muted small">
        Halaman {meta.current_page} dari {meta.last_page} · {meta.total} data
      </span>
      <button className="btn ghost small" disabled={meta.current_page >= meta.last_page} onClick={() => onPage(meta.current_page + 1)}>
        Berikutnya →
      </button>
    </div>
  );
}
