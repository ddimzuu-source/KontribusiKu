import { useState } from 'react';
import { api } from '../api/client.js';
import Modal from '../components/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync, errorText } from '../hooks.js';
import { FolderCard } from './Dashboard.jsx';

export default function Proyek() {
  const list = useAsync(() => api('GET', '/projects'), []);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState('all');

  const all = list.data?.data ?? [];
  const items = all.filter((p) => {
    if (filter === 'active') return p.status === 'active';
    if (filter === 'archived') return p.status === 'archived';
    return true;
  });

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="section-head">
        <div className="section-title">
          <h1>Proyek</h1>
          <span className="count-pill">{items.length}</span>
        </div>
        <button className="btn primary" onClick={() => setCreating(true)}>+ Proyek baru</button>
      </div>

      <div className="filter-pills">
        <button className={`filter-pill${filter === 'all' ? ' active' : ''}`} onClick={() => setFilter('all')}>Semua</button>
        <button className={`filter-pill${filter === 'active' ? ' active' : ''}`} onClick={() => setFilter('active')}>Aktif</button>
        <button className={`filter-pill${filter === 'archived' ? ' active' : ''}`} onClick={() => setFilter('archived')}>Diarsipkan</button>
      </div>

      {list.loading && <p className="muted">Memuat…</p>}
      {list.error && <p className="error">{errorText(list.error)}</p>}
      {list.data && items.length === 0 && (
        <div className="card"><p className="muted" style={{ margin: 0 }}>Belum ada proyek.</p></div>
      )}

      <div className="folders-grid">
        {items.map((p) => <FolderCard key={p.id} p={p} />)}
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
