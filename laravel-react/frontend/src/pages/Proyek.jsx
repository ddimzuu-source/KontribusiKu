import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync, errorText } from '../hooks.js';
import { ROLE_LABEL, fmtDate } from '../format.js';

export default function Proyek() {
  const list = useAsync(() => api('GET', '/projects'), []);
  const [creating, setCreating] = useState(false);

  return (
    <div className="stack">
      <div className="row between wrap">
        <h1>Proyek</h1>
        <button className="btn primary" onClick={() => setCreating(true)}>+ Proyek baru</button>
      </div>
      {list.loading && <p className="muted">Memuat…</p>}
      {list.error && <p className="error">{errorText(list.error)}</p>}
      {list.data && list.data.data.length === 0 && <p className="muted">Belum ada proyek.</p>}
      <div className="grid-cards">
        {list.data?.data.map((p) => {
          const pct = p.tasks_count ? Math.round((p.done_count / p.tasks_count) * 100) : 0;
          return (
            <Link key={p.id} to={`/proyek/${p.id}`} className="card project-card" data-testid="project-card">
              <div className="row between"><strong>{p.title}</strong><span className="chip">{ROLE_LABEL[p.my_role] ?? '—'}</span></div>
              <div className="muted small">Deadline {fmtDate(p.deadline)} · {p.status === 'archived' ? 'Diarsipkan' : 'Aktif'}</div>
              <div className="progress" aria-label={`Progres ${pct}%`}><span style={{ width: `${pct}%` }} /></div>
              <div className="muted small">{p.done_count}/{p.tasks_count} tugas selesai</div>
            </Link>
          );
        })}
      </div>
      {creating && <CreateProject onClose={() => setCreating(false)} onSaved={() => { setCreating(false); list.reload(); }} />}
    </div>
  );
}

function CreateProject({ onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ title: '', description: '', deadline: '' });
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Judul proyek wajib diisi.');
    try {
      await api('POST', '/projects', { ...form, deadline: form.deadline || null });
      toast('Proyek dibuat');
      onSaved();
    } catch (err) {
      setError(errorText(err));
    }
  };
  return (
    <Modal title="Proyek baru" onClose={onClose}>
      <form className="stack" onSubmit={submit} noValidate>
        <label className="field"><span>Judul</span><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
        <label className="field"><span>Deskripsi</span><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <label className="field"><span>Deadline</span><input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row end"><button type="button" className="btn ghost" onClick={onClose}>Batal</button><button className="btn primary">Buat proyek</button></div>
      </form>
    </Modal>
  );
}
