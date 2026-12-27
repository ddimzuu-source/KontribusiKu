import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { PinChip, StatusChip, UrgencyBar, getTaskUrgency } from '../components/Chips.jsx';
import { UserAvatar } from '../components/Layout.jsx';
import { useAsync, errorText } from '../hooks.js';
import { ROLE_LABEL, fmtDate, fmtTime } from '../format.js';
import { useAuth } from '../context/AuthContext.jsx';
import kampusParamadina from '../assets/kampus-paramadina.png';

export function FolderCard({ p }) {
  const pct = p.tasks_count ? Math.round((p.done_count / p.tasks_count) * 100) : 0;
  return (
    <Link
      to={`/proyek/${p.id}`}
      className={`folder-card${p.status === 'archived' ? ' archived' : ''}`}
      data-testid="project-card"
    >
      <div className="folder-visual" aria-hidden="true">
        <div className="folder-back" />
        <div className="folder-sheet s1">
          <div className="line accent" />
          <div className="line" />
          <div className="line short" />
        </div>
        <div className="folder-sheet s2">
          <div className="line accent" />
          <div className="line" />
          <div className="line short" />
        </div>
        <div className="folder-sheet s3">
          <div className="line accent" />
          <div className="line short" />
        </div>
        <div className="folder-front">
          <div className="folder-badge">
            <span>{ROLE_LABEL[p.my_role] ?? 'Tim'}</span>
            <span>{pct}%</span>
          </div>
          <div className="folder-progress">
            <span style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      <div className="folder-meta">
        <div style={{ minWidth: 0 }}>
          <strong>{p.title}</strong>
          <span>{p.done_count}/{p.tasks_count} tugas selesai · {fmtDate(p.deadline)}</span>
        </div>
        <div className="avatar-stack">
          {(p.members ?? []).slice(0, 2).map((m) => (
            <UserAvatar key={m.id} name={m.name} size="sm" />
          ))}
          {(p.members?.length ?? 0) > 2 && (
            <span className="avatar sm solid">+{p.members.length - 2}</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const dash = useAsync(() => api('GET', '/dashboard'), []);
  const projects = useAsync(() => api('GET', '/projects'), []);
  const tasks = useAsync(() => api('GET', '/tasks'), []);

  if (dash.loading) return <p className="muted">Memuat…</p>;
  if (dash.error) return <p className="error">{errorText(dash.error)}</p>;

  const s = dash.data.stats;
  const projectList = projects.data?.data ?? [];
  const taskList = (dash.data.pinned_tasks.length ? dash.data.pinned_tasks : tasks.data?.data ?? []).slice(0, 6);

  const stats = [
    { label: 'Projects', value: s.projects, highlight: true },
    { label: 'Pending Tasks', value: s.tasks_open },
    { label: 'Overdue', value: s.tasks_overdue },
    { label: 'In Review', value: s.tasks_review },
  ];

  const firstName = user?.name?.split(' ')[0] || 'Teman';

  return (
    <div className="stack" style={{ gap: 22 }}>
      <section className="hero-campus">
        <img src={kampusParamadina} alt="Kampus Universitas Paramadina" className="hero-campus-img" />
        <div className="hero-campus-overlay" aria-hidden="true" />
        <div className="hero-campus-content">
          <h1>Selamat datang, {firstName}!</h1>
          <p>Kelola proyek kelompok, pantau progres tugas, dan dokumentasikan kontribusi tim secara transparan di satu workspace.</p>
          <div className="row wrap" style={{ marginTop: 6 }}>
            <Link to="/proyek" className="btn hero-btn-light">+ Buka Proyek</Link>
            <Link to="/tugas" className="btn hero-btn-ghost">Lihat Tugas</Link>
          </div>
        </div>
      </section>

      <div className="stats stats-4">
        {stats.map((st) => (
          <div className={`stat${st.highlight ? ' highlight' : ''}`} key={st.label}>
            <span>{st.label}</span>
            <strong data-testid={`stat-${st.label}`}>{st.value}</strong>
          </div>
        ))}
      </div>

      {/* Folders Section */}
      <section className="stack-sm">
        <div className="section-head">
          <div className="section-title">
            <h2>Proyek</h2>
            <span className="count-pill">{projectList.length}</span>
          </div>
          <Link to="/proyek" className="small" style={{ fontWeight: 600 }}>Semua proyek →</Link>
        </div>
        {projectList.length === 0 ? (
          <div className="card"><p className="muted" style={{ margin: 0 }}>Belum ada proyek.</p></div>
        ) : (
          <div className="folders-grid">
            {projectList.slice(0, 4).map((p) => <FolderCard key={p.id} p={p} />)}
          </div>
        )}
      </section>

      {/* Files/Tasks Table Section */}
      <section className="stack-sm">
        <div className="section-head">
          <div className="section-title">
            <h2>{dash.data.pinned_tasks.length ? 'Tugas di-pin' : 'Tugas terbaru'}</h2>
            <span className="count-pill">{taskList.length}</span>
          </div>
          <Link to="/tugas" className="small" style={{ fontWeight: 600 }}>Semua tugas →</Link>
        </div>
        {taskList.length === 0 ? (
          <div className="card"><p className="muted" style={{ margin: 0 }}>Tidak ada tugas yang perlu perhatian khusus.</p></div>
        ) : (
          <div className="file-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tugas</th>
                  <th>Proyek</th>
                  <th>Penerima</th>
                  <th>Status</th>
                  <th>Deadline</th>
                </tr>
              </thead>
              <tbody>
                {taskList.map((t) => {
                  const u = getTaskUrgency(t);
                  return (
                  <tr key={t.id} className={`task-row urgency-row-${u.level}`}>
                    <td>
                      <div className="file-cell" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 5 }}>
                        <div className="row" style={{ gap: 8, width: '100%' }}>
                          <Link to={`/tugas/${t.id}`} className="file-title">{t.title}</Link>
                          {t.pinned && <PinChip task={t} />}
                        </div>
                        <UrgencyBar task={t} />
                      </div>
                    </td>
                    <td className="muted">{t.project_title}</td>
                    <td>
                      {t.assignees?.length ? (
                        <div className="row" style={{ gap: 6 }}>
                          <UserAvatar name={t.assignees[0].name} size="sm" />
                          <span className="small">{t.assignees[0].name}{t.assignees.length > 1 ? ` +${t.assignees.length - 1}` : ''}</span>
                        </div>
                      ) : (
                        <span className="subtle small">—</span>
                      )}
                    </td>
                    <td><StatusChip status={t.status} /></td>
                    <td className="muted small" style={{ whiteSpace: 'nowrap' }}>{fmtDate(t.deadline)}</td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Activity */}
      <section className="card stack-sm">
        <div className="section-head">
          <h2>Aktivitas terbaru</h2>
          <Link to="/laporan" className="small" style={{ fontWeight: 600 }}>Lihat laporan →</Link>
        </div>
        {dash.data.recent_activity.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>Belum ada aktivitas.</p>
        ) : (
          <ul className="list">
            {dash.data.recent_activity.map((a) => (
              <li key={a.id} className="row between wrap" style={{ borderBottom: '1px solid var(--line)', padding: '8px 0' }}>
                <div className="row" style={{ gap: 10 }}>
                  <UserAvatar name={a.user?.name ?? 'Sistem'} size="sm" />
                  <span>
                    <strong>{a.user?.name ?? 'Sistem'}</strong>{' '}
                    <span className="muted">— {a.detail}</span>
                  </span>
                </div>
                <small className="subtle">{fmtTime(a.created_at)}</small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
