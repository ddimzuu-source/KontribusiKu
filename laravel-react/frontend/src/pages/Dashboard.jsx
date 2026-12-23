import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import { PinChip, StatusChip } from "../components/Chips.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useAsync, errorText } from "../hooks.js";
import { fmtDate, fmtTime } from "../format.js";

export default function Dashboard() {
  const { user } = useAuth();
  const { loading, data, error } = useAsync(() => api("GET", "/dashboard"), []);

  if (loading) return <p className="muted">Memuat...</p>;
  if (error) return <p className="error">{errorText(error)}</p>;

  const s = data.stats;

  const stats = [
    ["Total Proyek", s.projects],
    ["Tugas Belum Selesai", s.tasks_open],
    ["Tugas Terlambat", s.tasks_overdue],
    ["Menunggu Review", s.tasks_review],
    ["Notifikasi Belum Dibaca", s.unread_notifications],
  ];

  const projects = data.projects_progress ?? [];

  console.log("DATA DASHBOARD:", data);

  return (
    <div className="stack">
      <div className="hero">
        <h1>Halo, {user?.name}!</h1>
        <p>Kelola proyek akademikmu dengan mudah bersama KontribusiKu.</p>
        <Link className="btn primary" to="/proyek">
          Lihat Proyek Saya
        </Link>
      </div>

      <section className="stats">
        {stats.map(([label, value]) => (
          <article className="stat" key={label}>
            <p className="muted">{label}</p>
            <h2>{value ?? 0}</h2>
          </article>
        ))}
      </section>

      <section className="card stack">
        <h2>Progress Proyek</h2>

        {projects.length === 0 ? (
          <p className="muted">Belum ada proyek yang tersedia.</p>
        ) : (
          projects.map((project) => (
            <div className="project-progress" key={project.id}>
              <div className="row">
                <strong>{project.title}</strong>
                <span className="muted">{project.progress}%</span>
              </div>

              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${project.progress}%` }}
                />
              </div>

              <small className="muted">
                {project.done_count} dari {project.tasks_count} tugas selesai
              </small>
            </div>
          ))
        )}
      </section>

      <section className="card stack">
        <h2>Tugas di-pin</h2>

        {data.pinned_tasks.length === 0 && (
          <p className="muted">Tidak ada tugas yang perlu perhatian khusus.</p>
        )}

        <ul className="list">
          {data.pinned_tasks.map((t) => (
            <li key={t.id}>
              <Link to={`/tugas/${t.id}`}>{t.title}</Link>
              <span className="muted">
                {" "}
                - {t.project_title} - deadline {fmtDate(t.deadline)}
              </span>
              <div className="row">
                <PinChip task={t} />
                <StatusChip status={t.status} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card stack">
        <h2>Aktivitas Terbaru</h2>

        {data.recent_activity.length === 0 && (
          <p className="muted">Belum ada aktivitas.</p>
        )}

        <ul className="list">
          {data.recent_activity.map((a) => (
            <li key={a.id}>
              <strong>{a.user?.name ?? "Sistem"}</strong> - {a.detail}{" "}
              <small className="muted">{fmtTime(a.created_at)}</small>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
