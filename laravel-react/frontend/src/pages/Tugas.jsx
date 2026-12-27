import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { PinChip, StatusChip, UrgencyBar, getTaskUrgency } from '../components/Chips.jsx';
import { UserAvatar } from '../components/Layout.jsx';
import Modal from '../components/Modal.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { useAsync, errorText } from '../hooks.js';
import { STATUS_LABEL, fmtDate } from '../format.js';

export default function Tugas() {
  const [mine, setMine] = useState(false);
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);

  const tasks = useAsync(() => {
    const q = new URLSearchParams();
    if (mine) q.set('mine', '1');
    if (status) q.set('status', status);
    return api('GET', `/tasks?${q}`);
  }, [mine, status]);

  const projects = useAsync(() => api('GET', '/projects'), []);
  const leaderProjects = useMemo(() => (projects.data?.data ?? []).filter((p) => p.my_role === 'leader' && p.status === 'active'), [projects.data]);
  const list = tasks.data?.data ?? [];

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="section-head">
        <div className="section-title">
          <h1>Tugas</h1>
          <span className="count-pill">{list.length}</span>
        </div>
        {leaderProjects.length > 0 && <button className="btn primary" onClick={() => setCreating(true)}>+ Tugas baru</button>}
      </div>

      <div className="row between wrap">
        <div className="filter-pills">
          <button className={`filter-pill${status === '' ? ' active' : ''}`} onClick={() => setStatus('')}>Semua</button>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <button key={k} className={`filter-pill${status === k ? ' active' : ''}`} onClick={() => setStatus(k)}>{v}</button>
          ))}
        </div>
        <label className="check small">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Hanya tugas saya
        </label>
      </div>

      {tasks.loading && <p className="muted">Memuat…</p>}
      {tasks.error && <p className="error">{errorText(tasks.error)}</p>}
      {tasks.data && list.length === 0 && (
        <div className="card"><p className="muted" style={{ margin: 0 }}>Belum ada tugas.</p></div>
      )}

      {list.length > 0 && (
        <div className="file-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tugas</th>
                <th>Proyek</th>
                <th>Penerima</th>
                <th>Status</th>
                <th>Deadline</th>
                <th>Komentar</th>
              </tr>
            </thead>
            <tbody>
              {list.map((t) => {
                const u = getTaskUrgency(t);
                return (
                <tr key={t.id} data-testid="task-item" className={`task-row urgency-row-${u.level}`}>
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
                    {t.assignees.length ? (
                      <div className="row" style={{ gap: 6 }}>
                        <UserAvatar name={t.assignees[0].name} size="sm" />
                        <span className="small">{t.assignees.map((a) => a.name).join(', ')}</span>
                      </div>
                    ) : (
                      <span className="subtle small">—</span>
                    )}
                  </td>
                  <td><StatusChip status={t.status} /></td>
                  <td className="muted small" style={{ whiteSpace: 'nowrap' }}>{fmtDate(t.deadline)}</td>
                  <td className="muted small">{t.comments_count}</td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {creating && (
        <CreateTaskModal projects={leaderProjects} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); tasks.reload(); }} />
      )}
    </div>
  );
}

function CreateTaskModal({ projects, onClose, onSaved }) {
  const [projectId, setProjectId] = useState(projects[0]?.id);
  const detail = useAsync(() => api('GET', `/projects/${projectId}`), [projectId]);
  return (
    <Modal title="Tugas baru" onClose={onClose}>
      <label className="field">
        <span>Proyek</span>
        <select aria-label="Proyek" value={projectId} onChange={(e) => setProjectId(Number(e.target.value))}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </label>
      {detail.data && (
        <TaskForm projectId={projectId} members={detail.data.data.members} onSaved={onSaved} onCancel={onClose} />
      )}
    </Modal>
  );
}
