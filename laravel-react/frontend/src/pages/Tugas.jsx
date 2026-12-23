import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { PinChip, StatusChip } from '../components/Chips.jsx';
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

  return (
    <div className="stack">
      <div className="row between wrap">
        <h1>Tugas</h1>
        {leaderProjects.length > 0 && <button className="btn primary" onClick={() => setCreating(true)}>+ Tugas baru</button>}
      </div>

      <div className="row wrap">
        <label className="check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Hanya tugas saya</label>
        <select aria-label="Filter status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Semua status</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {tasks.loading && <p className="muted">Memuat…</p>}
      {tasks.error && <p className="error">{errorText(tasks.error)}</p>}
      {tasks.data && tasks.data.data.length === 0 && <p className="muted">Belum ada tugas.</p>}

      <ul className="task-list">
        {tasks.data?.data.map((t) => (
          <li key={t.id} className={`card task-item ${t.pinned ? 'pinned' : ''}`} data-testid="task-item">
            <div className="row between wrap">
              <Link to={`/tugas/${t.id}`} className="task-title">{t.title}</Link>
              <div className="row"><PinChip task={t} /><StatusChip status={t.status} /></div>
            </div>
            <div className="muted small">
              {t.project_title} · deadline {fmtDate(t.deadline)} · {t.assignees.map((a) => a.name).join(', ') || 'Belum ada penerima'} · 💬 {t.comments_count}
            </div>
          </li>
        ))}
      </ul>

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
