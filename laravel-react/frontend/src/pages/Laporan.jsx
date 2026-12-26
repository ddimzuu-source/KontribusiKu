import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { UserAvatar } from '../components/Layout.jsx';
import { useAsync, errorText } from '../hooks.js';
import { PIN_LABEL, STATUS_LABEL } from '../format.js';

export default function Laporan() {
  const projects = useAsync(() => api('GET', '/projects'), []);
  const [picked, setPicked] = useState(null);
  const projectId = picked ?? projects.data?.data[0]?.id ?? null;
  const report = useAsync(() => (projectId ? api('GET', `/projects/${projectId}/report`) : Promise.resolve(null)), [projectId]);

  if (projects.loading) return <p className="muted">Memuat…</p>;
  if (projects.error) return <p className="error">{errorText(projects.error)}</p>;
  if (projects.data.data.length === 0) return <p className="muted">Belum ada proyek. Buat proyek dulu di menu Proyek.</p>;

  const r = report.data;
  const totalAssigned = r ? r.members.reduce((sum, m) => sum + m.assigned, 0) : 0;
  const totalDone = r ? r.members.reduce((sum, m) => sum + m.done, 0) : 0;
  const totalRevs = r ? r.members.reduce((sum, m) => sum + m.revisions, 0) : 0;
  const totalLate = r ? r.members.reduce((sum, m) => sum + m.overdue, 0) : 0;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="section-head">
        <div>
          <h1>Laporan</h1>
          <p className="muted small" style={{ margin: '2px 0 0' }}>Ringkasan kontribusi dan review per proyek.</p>
        </div>
        <select aria-label="Pilih proyek" value={projectId ?? ''} onChange={(e) => setPicked(Number(e.target.value))}>
          {projects.data.data.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </div>

      {report.loading && <p className="muted">Memuat laporan…</p>}
      {report.error && <p className="error">{errorText(report.error)}</p>}

      {r && (
        <>
          <div className="stats">
            <div className="stat highlight"><span>Total Tugas</span><strong>{totalAssigned}</strong></div>
            <div className="stat"><span>Selesai</span><strong>{totalDone}</strong></div>
            <div className="stat"><span>Revisi</span><strong>{totalRevs}</strong></div>
            <div className="stat"><span>Terlambat</span><strong>{totalLate}</strong></div>
          </div>

          <p className="muted small" style={{ margin: 0 }}>
            {r.scope === 'all' ? 'Anda melihat seluruh anggota dan tugas proyek.' : 'Anda hanya melihat data Anda sendiri.'}
          </p>

          <section className="stack-sm">
            <h2>Kontribusi anggota</h2>
            <div className="file-table-wrap">
              <table data-testid="report-members">
                <thead>
                  <tr><th>Nama</th><th>Tugas</th><th>Selesai</th><th>Terlambat</th><th>Pengumpulan</th><th>Revisi</th><th>Progres</th><th>Point</th></tr>
                </thead>
                <tbody>
                  {r.members.map((m) => (
                    <tr key={m.user.id}>
                      <td>
                        <div className="row" style={{ gap: 8 }}>
                          <UserAvatar name={m.user.name} size="sm" />
                          <strong>{m.user.name}</strong>
                        </div>
                      </td>
                      <td>{m.assigned}</td><td>{m.done}</td><td>{m.overdue}</td>
                      <td>{m.submissions}</td><td>{m.revisions}</td>
                      <td>
                        <div className="row" style={{ gap: 8, minWidth: 100 }}>
                          <div className="progress" style={{ flex: 1 }}><span style={{ width: `${m.completion_rate}%` }} /></div>
                          <span className="small">{m.completion_rate}%</span>
                        </div>
                      </td>
                      <td><strong style={{ color: 'var(--blue)' }}>{m.points}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card stack-sm" style={{ padding: 14 }}>
              <details>
                <summary className="small">Aturan point</summary>
                <ul className="small muted" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                  <li>+{r.point_rules.approved} untuk setiap tugas yang disetujui</li>
                  <li>+{r.point_rules.on_time_bonus} bonus jika selesai tepat waktu atau sebelum deadline</li>
                  <li>−{r.point_rules.revision_penalty} untuk setiap revisi; nilai minimum 0</li>
                </ul>
              </details>
              <p className="muted small" style={{ margin: 0 }}>{r.disclaimer}</p>
            </div>
          </section>

          <section className="stack-sm">
            <h2>Ringkasan review per tugas</h2>
            {r.review_summary.length === 0 ? (
              <div className="card"><p className="muted" style={{ margin: 0 }}>Belum ada tugas.</p></div>
            ) : (
              <div className="file-table-wrap">
                <table data-testid="review-summary">
                  <thead>
                    <tr><th>Tugas</th><th>Status</th><th>Penerima</th><th>Pengumpulan</th><th>Disetujui</th><th>Revisi</th><th>Menunggu</th><th>Catatan terakhir</th></tr>
                  </thead>
                  <tbody>
                    {r.review_summary.map((t) => (
                      <tr key={t.task_id}>
                        <td><Link to={`/tugas/${t.task_id}`} className="file-title">{t.title}</Link></td>
                        <td><span className={`chip status-${t.status}`}>{STATUS_LABEL[t.status]}</span></td>
                        <td className="small muted">{t.assignees.join(', ') || '—'}</td>
                        <td>{t.submissions}</td><td>{t.approved}</td><td>{t.revisions}</td><td>{t.pending}</td>
                        <td className="small muted">{t.last_note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted small" style={{ margin: 0 }}>Pin otomatis: {PIN_LABEL.overdue} atau {PIN_LABEL.due_soon} untuk tugas dengan deadline dekat.</p>
          </section>
        </>
      )}
    </div>
  );
}
