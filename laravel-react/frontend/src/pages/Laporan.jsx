import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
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
  return (
    <div className="stack">
      <div className="row between wrap">
        <h1>Laporan</h1>
        <select aria-label="Pilih proyek" value={projectId ?? ''} onChange={(e) => setPicked(Number(e.target.value))}>
          {projects.data.data.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </div>

      {report.loading && <p className="muted">Memuat laporan…</p>}
      {report.error && <p className="error">{errorText(report.error)}</p>}

      {r && (
        <>
          <p className="muted small">
            {r.scope === 'all' ? 'Anda melihat seluruh anggota dan tugas proyek.' : 'Anda hanya melihat data Anda sendiri.'}
          </p>

          <section className="card stack">
            <h2>Kontribusi anggota</h2>
            <div className="table-wrap">
              <table data-testid="report-members">
                <thead>
                  <tr><th>Nama</th><th>Tugas</th><th>Selesai</th><th>Terlambat</th><th>Pengumpulan</th><th>Revisi</th><th>Progres</th><th>Point</th></tr>
                </thead>
                <tbody>
                  {r.members.map((m) => (
                    <tr key={m.user.id}>
                      <td>{m.user.name}</td><td>{m.assigned}</td><td>{m.done}</td><td>{m.overdue}</td>
                      <td>{m.submissions}</td><td>{m.revisions}</td><td>{m.completion_rate}%</td><td><strong>{m.points}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <details>
              <summary>Aturan point</summary>
              <ul className="small">
                <li>+{r.point_rules.approved} untuk setiap tugas yang disetujui</li>
                <li>+{r.point_rules.on_time_bonus} bonus jika selesai tepat waktu atau sebelum deadline</li>
                <li>−{r.point_rules.revision_penalty} untuk setiap revisi; nilai minimum 0</li>
              </ul>
            </details>
            <p className="muted small">{r.disclaimer}</p>
          </section>

          <section className="card stack">
            <h2>Ringkasan review per tugas</h2>
            {r.review_summary.length === 0 && <p className="muted">Belum ada tugas.</p>}
            <div className="table-wrap">
              <table data-testid="review-summary">
                <thead>
                  <tr><th>Tugas</th><th>Status</th><th>Penerima</th><th>Pengumpulan</th><th>Disetujui</th><th>Revisi</th><th>Menunggu</th><th>Catatan terakhir</th></tr>
                </thead>
                <tbody>
                  {r.review_summary.map((t) => (
                    <tr key={t.task_id}>
                      <td><Link to={`/tugas/${t.task_id}`}>{t.title}</Link></td>
                      <td>{STATUS_LABEL[t.status]}</td>
                      <td>{t.assignees.join(', ') || '—'}</td>
                      <td>{t.submissions}</td><td>{t.approved}</td><td>{t.revisions}</td><td>{t.pending}</td>
                      <td>{t.last_note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted small">Pin otomatis: {PIN_LABEL.overdue} atau {PIN_LABEL.due_soon} untuk tugas dengan deadline dekat.</p>
          </section>
        </>
      )}
    </div>
  );
}
