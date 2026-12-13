import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { PinChip, StatusChip } from '../components/Chips.jsx';
import { useAsync, errorText } from '../hooks.js';
import { fmtDate, fmtTime } from '../format.js';

export default function Dashboard() {
  const { loading, data, error } = useAsync(() => api('GET', '/dashboard'), []);
  if (loading) return <p className="muted">Memuat…</p>;
  if (error) return <p className="error">{errorText(error)}</p>;

  const s = data.stats;
  const stats = [
    ['Proyek', s.projects],
    ['Tugas belum selesai', s.tasks_open],
    ['Terlambat', s.tasks_overdue],
    ['Menunggu review', s.tasks_review],
    ['Notifikasi belum dibaca', s.unread_notifications],
  ];

  return (
    <div className="stack">
      <h1>Dashboard</h1>
      <div className="stats">
        {stats.map(([label, value]) => (
          <div className="card stat" key={label}>
            <span className="muted">{label}</span>
            <strong data-testid={`stat-${label}`}>{value}</strong>
          </div>
        ))}
      </div>

      <section className="card stack">
        <h2>Tugas di-pin</h2>
        {data.pinned_tasks.length === 0 && <p className="muted">Tidak ada tugas yang perlu perhatian khusus.</p>}
        <ul className="list">
          {data.pinned_tasks.map((t) => (
            <li key={t.id}>
              <Link to={`/tugas/${t.id}`}>{t.title}</Link>
              <span className="muted"> · {t.project_title} · deadline {fmtDate(t.deadline)}</span>
              <div className="row"><PinChip task={t} /><StatusChip status={t.status} /></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card stack">
        <h2>Aktivitas terbaru</h2>
        {data.recent_activity.length === 0 && <p className="muted">Belum ada aktivitas.</p>}
        <ul className="list">
          {data.recent_activity.map((a) => (
            <li key={a.id}>
              <strong>{a.user?.name ?? 'Sistem'}</strong> — {a.detail} <small className="muted">{fmtTime(a.created_at)}</small>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
