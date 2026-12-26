import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api, download } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PinChip, StatusChip } from '../components/Chips.jsx';
import Modal from '../components/Modal.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { useAsync, errorText } from '../hooks.js';
import { ROLE_LABEL, fmtDate, fmtTime } from '../format.js';

export default function TaskDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState('');

  const task = useAsync(() => api('GET', `/tasks/${id}`), [id]);
  const project = useAsync(() => (task.data ? api('GET', `/projects/${task.data.data.project_id}`) : Promise.resolve(null)), [task.data?.data.project_id]);

  if (task.loading) return <p className="muted">Memuat…</p>;
  if (task.error) return <p className="error">{errorText(task.error)}</p>;

  const t = task.data.data;
  const myRole = project.data?.data.my_role;
  const isArchived = project.data?.data.status === 'archived';
  const isLeader = myRole === 'leader';
  const isAssignee = t.assignees.some((a) => a.id === user.id);
  const canMove = !isArchived && (isAssignee || isLeader) && !['submitted', 'done'].includes(t.status);
  const reload = () => task.reload();

  const act = async (fn, okText) => {
    setErr('');
    try {
      await fn();
      toast(okText);
      reload();
    } catch (e) {
      setErr(errorText(e));
    }
  };

  const setStatus = (status) => act(() => api('PATCH', `/tasks/${t.id}/status`, { status }), 'Status diperbarui');
  const remove = async () => {
    if (!window.confirm('Hapus tugas ini?')) return;
    try {
      await api('DELETE', `/tasks/${t.id}`);
      toast('Tugas dihapus');
      navigate('/tugas');
    } catch (e) {
      setErr(errorText(e));
    }
  };

  return (
    <div className="stack">
      <p className="muted small"><Link to="/tugas">← Tugas</Link>{project.data && <> · <Link to={`/proyek/${t.project_id}`}>{t.project_title}</Link></>}</p>

      <section className="card stack">
        <div className="row between wrap">
          <h1>{t.title}</h1>
          <div className="row"><PinChip task={t} /><StatusChip status={t.status} /></div>
        </div>
        <p>{t.description || <span className="muted">Tanpa deskripsi.</span>}</p>
        <p className="muted small">Deadline: {fmtDate(t.deadline)} · Penerima: {t.assignees.map((a) => a.name).join(', ') || '—'} · Peran Anda: {myRole ? ROLE_LABEL[myRole] : "—"}</p>

        {canMove && (
          <div className="row wrap">
            {t.status !== 'in_progress' && <button className="btn" onClick={() => setStatus('in_progress')}>Mulai dikerjakan</button>}
            {t.status === 'in_progress' && <button className="btn" onClick={() => setStatus('todo')}>Kembalikan ke belum dikerjakan</button>}
          </div>
        )}
        {isLeader && !isArchived && (
          <div className="row wrap">
            <button className="btn" onClick={() => setEditing(true)}>Ubah tugas</button>
            <button className="btn danger" onClick={remove}>Hapus</button>
          </div>
        )}
        {isArchived && <p className="muted small">Proyek sudah diarsipkan. Tugas hanya dapat dibaca.</p>}
        {err && <p className="error" role="alert">{err}</p>}
      </section>

      {isAssignee && !isArchived && !['submitted', 'done'].includes(t.status) && (
        <SubmitForm taskId={t.id} onDone={() => { toast('Pengumpulan terkirim'); reload(); }} />
      )}

      <section className="card stack">
        <h2>Pengumpulan</h2>
        {t.submissions.length === 0 && <p className="muted">Belum ada pengumpulan.</p>}
        {t.submissions.map((s) => (
          <SubmissionItem key={s.id} s={s} isLeader={isLeader} isArchived={isArchived} onReviewed={() => { toast('Review tersimpan'); reload(); }} />
        ))}
      </section>

      <CommentsPanel taskId={t.id} isLeader={isLeader} isArchived={isArchived} />

      {editing && (
        <Modal title="Ubah tugas" onClose={() => setEditing(false)}>
          <TaskForm
            projectId={t.project_id}
            members={project.data?.data.members ?? []}
            initial={t}
            onSaved={() => { setEditing(false); reload(); }}
            onCancel={() => setEditing(false)}
          />
        </Modal>
      )}
    </div>
  );
}

function SubmitForm({ taskId, onDone }) {
  const [type, setType] = useState('link');
  const [linkUrl, setLinkUrl] = useState('');
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (type === 'link' && !/^https?:\/\/.+/.test(linkUrl)) return setError('Link harus diawali http:// atau https://');
    if (type === 'file' && !file) return setError('Pilih file terlebih dahulu.');
    setBusy(true);
    try {
      if (type === 'file') {
        const fd = new FormData();
        fd.append('type', 'file');
        fd.append('file', file);
        fd.append('note', note);
        await api('POST', `/tasks/${taskId}/submissions`, fd);
      } else {
        await api('POST', `/tasks/${taskId}/submissions`, { type: 'link', link_url: linkUrl, note });
      }
      setLinkUrl(''); setFile(null); setNote('');
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card stack" onSubmit={submit} noValidate>
      <h2>Kumpulkan pekerjaan</h2>
      <div className="row wrap">
        <label className="check"><input type="radio" name="type" checked={type === 'link'} onChange={() => setType('link')} /> Link</label>
        <label className="check"><input type="radio" name="type" checked={type === 'file'} onChange={() => setType('file')} /> File</label>
      </div>
      {type === 'link'
        ? <label className="field"><span>Link</span><input placeholder="https://…" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} /></label>
        : <label className="field"><span>File (maks 10 MB)</span><input type="file" aria-label="File" onChange={(e) => setFile(e.target.files[0] || null)} /></label>}
      <label className="field"><span>Catatan (opsional)</span><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>Kirim pengumpulan</button>
    </form>
  );
}

function SubmissionItem({ s, isLeader, isArchived, onReviewed }) {
  const { user } = useAuth();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const canReview = isLeader && !isArchived && s.status === 'pending' && s.user.id !== user.id;

  const review = async (decision) => {
    setError('');
    if (decision === 'revision' && !note.trim()) return setError('Catatan revisi wajib diisi.');
    try {
      await api('POST', `/submissions/${s.id}/review`, { decision, note: note.trim() || null });
      setNote('');
      onReviewed();
    } catch (e) {
      setError(errorText(e));
      toast(errorText(e), 'err');
    }
  };

  return (
    <div className="sub-item" data-testid="submission">
      <div className="row between wrap">
        <strong>v{s.version} · {s.user.name}</strong>
        <span className={`chip sub-${s.status}`}>{s.status === 'pending' ? 'Menunggu' : s.status === 'approved' ? 'Disetujui' : 'Revisi'}</span>
      </div>
      <div className="small">
        {s.type === 'link' ? <a href={s.link_url} target="_blank" rel="noreferrer">{s.link_url}</a> : <span>📎 {s.file_name}</span>}
      </div>
      {s.type === 'file' && (
        <div>
          <button className="btn ghost small" onClick={async () => {
            try {
              await download(`/submissions/${s.id}/download`, s.file_name);
            } catch (e) {
              toast(errorText(e), 'err');
            }
          }}>Unduh file</button>
        </div>
      )}
      {s.note && <p className="small">Catatan pengumpul: {s.note}</p>}
      <small className="muted">{fmtTime(s.created_at)}</small>
      {s.review && (
        <p className="small review">
          Review oleh {s.review.reviewer.name}: <strong>{s.review.decision === 'approved' ? 'disetujui' : 'revisi'}</strong>
          {s.review.note && <> — {s.review.note}</>}
        </p>
      )}
      {canReview && (
        <div className="stack">
          <textarea rows={2} placeholder="Catatan (wajib untuk revisi)" aria-label={`Catatan review v${s.version}`} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="row wrap">
            <button className="btn primary" onClick={() => review('approved')}>Setujui</button>
            <button className="btn" onClick={() => review('revision')}>Minta revisi</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      )}
      {isLeader && s.user.id === user.id && s.status === 'pending' && <p className="muted small">Leader tidak bisa mereview pengumpulannya sendiri.</p>}
    </div>
  );
}

function CommentsPanel({ taskId, isLeader, isArchived }) {
  const { user } = useAuth();
  const toast = useToast();
  const list = useAsync(() => api('GET', `/tasks/${taskId}/comments`), [taskId]);
  const [body, setBody] = useState('');

  const send = async (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      await api('POST', `/tasks/${taskId}/comments`, { body: body.trim() });
      setBody('');
      list.reload();
    } catch (err) {
      toast(errorText(err), 'err');
    }
  };

  const del = async (id) => {
    try {
      await api('DELETE', `/comments/${id}`);
      list.reload();
    } catch (err) {
      toast(errorText(err), 'err');
    }
  };

  return (
    <section className="card stack" data-testid="task-comments">
      <h2>Komentar tugas</h2>
      {list.data?.data.length === 0 && <p className="muted">Belum ada komentar.</p>}
      <ul className="list">
        {list.data?.data.map((c) => (
          <li key={c.id} className="comment">
            <div className="row between"><strong>{c.user.name}</strong><small className="muted">{fmtTime(c.created_at)}</small></div>
            <p>{c.body}</p>
            {c.can_delete && <button className="btn ghost small" onClick={() => del(c.id)}>Hapus</button>}
          </li>
        ))}
      </ul>
      {isArchived ? (
        <p className="muted small">Proyek sudah diarsipkan. Komentar baru dinonaktifkan.</p>
      ) : (
        <form className="row wrap" onSubmit={send}>
          <input aria-label="Tulis komentar" placeholder={`Komentar sebagai ${user.name}`} value={body} onChange={(e) => setBody(e.target.value)} style={{ flex: 1 }} />
          <button className="btn primary">Kirim</button>
        </form>
      )}
      {!isLeader && !isArchived && <p className="muted small">Semua anggota proyek bisa menulis komentar di tugas.</p>}
    </section>
  );
}
