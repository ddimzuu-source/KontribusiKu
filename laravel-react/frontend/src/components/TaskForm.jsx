import { useState } from 'react';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { errorText } from '../hooks.js';

/** Form buat/ubah tugas. Penerima hanya boleh anggota proyek (members). */
export default function TaskForm({ projectId, members, initial, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    deadline: initial?.deadline ?? '',
    assignee_ids: initial?.assignees?.map((a) => a.id) ?? [],
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const toggle = (id) =>
    setForm((f) => ({
      ...f,
      assignee_ids: f.assignee_ids.includes(id) ? f.assignee_ids.filter((x) => x !== id) : [...f.assignee_ids, id],
    }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.title.trim()) return setError('Judul tugas wajib diisi.');
    setBusy(true);
    try {
      const payload = { title: form.title.trim(), description: form.description, deadline: form.deadline || null, assignee_ids: form.assignee_ids };
      const r = initial
        ? await api('PUT', `/tasks/${initial.id}`, payload)
        : await api('POST', `/projects/${projectId}/tasks`, payload);
      toast(initial ? 'Tugas diperbarui' : 'Tugas dibuat');
      onSaved(r.data);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="stack" noValidate>
      <label className="field">
        <span>Judul</span>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={150} />
      </label>
      <label className="field">
        <span>Deskripsi</span>
        <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </label>
      <label className="field">
        <span>Deadline</span>
        <input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
      </label>
      <fieldset className="field">
        <legend>Penerima (anggota proyek)</legend>
        <div className="checks">
          {members.map((m) => (
            <label key={m.id} className="check">
              <input type="checkbox" checked={form.assignee_ids.includes(m.id)} onChange={() => toggle(m.id)} />
              {m.name}
            </label>
          ))}
        </div>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row end">
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Batal</button>}
        <button className="btn primary" disabled={busy}>{initial ? 'Simpan' : 'Buat tugas'}</button>
      </div>
    </form>
  );
}
