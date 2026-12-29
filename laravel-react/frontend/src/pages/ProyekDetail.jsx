import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { PinChip, StatusChip } from '../components/Chips.jsx';
import Modal from '../components/Modal.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync, errorText } from '../hooks.js';
import { ROLE_LABEL, fmtDate, fmtTime } from '../format.js';

const TABS = [
  ['tugas', 'Tugas'],
  ['anggota', 'Anggota'],
  ['komentar', 'Komentar'],
  ['chat', 'Chat'],
];

export default function ProyekDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState('tugas');
  const project = useAsync(() => api('GET', `/projects/${id}`), [id]);

  if (project.loading) return <p className="muted">Memuat…</p>;
  if (project.error) return <p className="error">{errorText(project.error)}</p>;

  const p = project.data.data;
  const isLeader = p.my_role === 'leader';
  const isArchived = p.status === 'archived';

    const toggleArchive = async () => {
    try {
      await api('POST', `/projects/${p.id}/${p.status === 'archived' ? 'unarchive' : 'archive'}`);
      toast('Status proyek diperbarui');
      window.dispatchEvent(new Event('kk:projects-changed'));
      project.reload();
    } catch (e) {
      toast(errorText(e), 'err');
    }
  };
  
  const remove = async () => {
    if (!window.confirm('Hapus proyek ini beserta tugasnya?')) return;
    try {
      await api('DELETE', `/projects/${p.id}`);
      toast('Proyek dihapus');
      navigate('/proyek');
    } catch (e) {
      toast(errorText(e), 'err');
    }
  };

  return (
    <div className="stack">
      <p className="muted small"><Link to="/proyek">← Proyek</Link></p>
      <div className="row between wrap">
        <div>
          <h1>{p.title}</h1>
          <p className="muted small">Peran Anda: <strong>{ROLE_LABEL[p.my_role]}</strong> · Deadline {fmtDate(p.deadline)} · {p.status === 'archived' ? 'Diarsipkan' : 'Aktif'}</p>
          {p.description && <p>{p.description}</p>}
        </div>
        {isLeader && (
          <div className="row wrap">
            <button className="btn" onClick={toggleArchive}>{p.status === 'archived' ? 'Aktifkan lagi' : 'Arsipkan'}</button>
            <button className="btn danger" onClick={remove}>Hapus</button>
          </div>
        )}
      </div>

      <nav className="tabs" role="tablist">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'tab active' : 'tab'} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>

      {tab === 'tugas' && <TasksTab project={p} isLeader={isLeader} isArchived={isArchived} />}
      {tab === 'anggota' && <MembersTab project={p} isLeader={isLeader} isArchived={isArchived} onChange={project.reload} />}
      {tab === 'komentar' && <ProjectComments project={p} isLeader={isLeader} isArchived={isArchived} />}
      {tab === 'chat' && <Chat projectId={p.id} isArchived={isArchived} />}
    </div>
  );
}

function TasksTab({ project, isLeader, isArchived }) {
  const tasks = useAsync(() => api('GET', `/projects/${project.id}/tasks`), [project.id]);
  const [creating, setCreating] = useState(false);
  return (
    <section className="stack">
      {isLeader && !isArchived && <div><button className="btn primary" onClick={() => setCreating(true)}>+ Tugas di proyek ini</button></div>}
      {tasks.data?.data.length === 0 && <p className="muted">Belum ada tugas.</p>}
      <ul className="task-list">
        {tasks.data?.data.map((t) => (
          <li key={t.id} className={`card task-item ${t.pinned ? 'pinned' : ''}`}>
            <div className="row between wrap">
              <Link to={`/tugas/${t.id}`} className="task-title">{t.title}</Link>
              <div className="row"><PinChip task={t} /><StatusChip status={t.status} /></div>
            </div>
            <div className="muted small">deadline {fmtDate(t.deadline)} · {t.assignees.map((a) => a.name).join(', ') || 'Belum ada penerima'}</div>
          </li>
        ))}
      </ul>
      {creating && (
        <Modal title="Tugas baru" onClose={() => setCreating(false)}>
          <TaskForm
            projectId={project.id}
            members={project.members}
            onSaved={() => { setCreating(false); tasks.reload(); }}
            onCancel={() => setCreating(false)}
          />
        </Modal>
      )}
    </section>
  );
}

function MembersTab({ project, isLeader, isArchived, onChange }) {
  const { user } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const search = useAsync(() => (q.trim().length >= 2 ? api('GET', `/users/search?q=${encodeURIComponent(q.trim())}`) : Promise.resolve({ data: [] })), [q]);
  const memberIds = new Set(project.members.map((m) => m.id));

  const add = async (uid) => {
    try {
      await api('POST', `/projects/${project.id}/members`, { user_id: uid });
      toast('Anggota ditambahkan');
      setQ('');
      onChange();
    } catch (e) {
      toast(errorText(e), 'err');
    }
  };
  const setRole = async (uid, role) => {
    try {
      await api('PATCH', `/projects/${project.id}/members/${uid}`, { role });
      toast(role === 'leader' ? 'Kepemimpinan dipindahkan' : 'Peran diperbarui');
      onChange();
    } catch (e) {
      toast(errorText(e), 'err');
    }
  };
  const remove = async (uid, name) => {
    if (!window.confirm(`Keluarkan ${name} dari proyek?`)) return;
    try {
      await api('DELETE', `/projects/${project.id}/members/${uid}`);
      toast('Anggota dikeluarkan');
      onChange();
    } catch (e) {
      toast(errorText(e), 'err');
    }
  };

  return (
    <section className="stack">
      <ul className="list card">
        {project.members.map((m) => (
          <li key={m.id} className="row between wrap member-row" data-testid="member-row">
            <span><strong>{m.name}</strong> <span className="muted small">{m.email}</span></span>
            <div className="row wrap">
              {isLeader && !isArchived && m.id !== user.id && (
                <select aria-label={`Peran ${m.name}`} value={m.role} onChange={(e) => setRole(m.id, e.target.value)}>
                  <option value="member">Anggota</option>
                  <option value="leader">Jadikan leader</option>
                </select>
              )}
              {!isLeader || isArchived || m.id === user.id ? <span className="chip">{ROLE_LABEL[m.role]}</span> : null}
              {isLeader && !isArchived && m.role !== 'leader' && <button className="btn ghost small" onClick={() => remove(m.id, m.name)}>Keluarkan</button>}
            </div>
          </li>
        ))}
      </ul>

      {isLeader && !isArchived && (
        <div className="card stack">
          <h2>Tambah anggota</h2>
          <input aria-label="Cari anggota" placeholder="Cari nama atau email (min. 2 huruf)" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="list">
            {search.data?.data.filter((u) => !memberIds.has(u.id)).map((u) => (
              <li key={u.id} className="row between">
                <span>{u.name} <span className="muted small">{u.email}</span></span>
                <button className="btn small" onClick={() => add(u.id)}>Tambahkan</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function ProjectComments({ project, isLeader, isArchived }) {
  const toast = useToast();
  const list = useAsync(() => api('GET', `/projects/${project.id}/comments`), [project.id]);
  const [body, setBody] = useState('');

  const send = async (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      await api('POST', `/projects/${project.id}/comments`, { body: body.trim() });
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
    <section className="stack card">
      <h2>Komentar proyek</h2>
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
      {isLeader && !isArchived
        ? (
          <form className="row wrap" onSubmit={send}>
            <input aria-label="Tulis komentar proyek" placeholder="Tulis pengumuman untuk anggota" value={body} onChange={(e) => setBody(e.target.value)} style={{ flex: 1 }} />
            <button className="btn primary">Kirim</button>
          </form>
        )
        : <p className="muted small">{isArchived ? 'Proyek sudah diarsipkan.' : 'Hanya leader yang menulis komentar proyek. Anda bisa membaca semuanya.'}</p>}
    </section>
  );
}

function Chat({ projectId, isArchived }) {
  const toast = useToast();
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const lastId = useRef(0);
  const activeProject = useRef(projectId);
  const box = useRef(null);

  const poll = async (targetId = activeProject.current) => {
    try {
      const r = await api('GET', `/projects/${targetId}/messages?after_id=${lastId.current}`);
      if (activeProject.current !== targetId) return;
      if (r.data.length) {
        lastId.current = Math.max(lastId.current, r.data[r.data.length - 1].id);
        setMessages((prev) => [...prev, ...r.data.filter((m) => !prev.some((x) => x.id === m.id))]);
      }
    } catch {
      /* coba lagi pada siklus berikutnya */
    }
  };

  useEffect(() => {
    activeProject.current = projectId;
    setMessages([]);
    lastId.current = 0;
    poll(projectId);
    const id = setInterval(() => poll(projectId), 3000);
    return () => {
      activeProject.current = null;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages.length]);

  const send = async (e) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    try {
      const r = await api('POST', `/projects/${projectId}/messages`, { body: text });
      setBody('');
      setMessages((prev) => (prev.some((x) => x.id === r.data.id) ? prev : [...prev, r.data]));
      lastId.current = Math.max(lastId.current, r.data.id);
    } catch (err) {
      toast(errorText(err), 'err');
    }
  };

  return (
    <section className="card stack chat">
      <div className="chat-box" ref={box} data-testid="chat-box" aria-live="polite">
        {messages.length === 0 && <p className="muted">Belum ada pesan.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`bubble ${m.user.id === user.id ? 'mine' : ''}`}>
            <small className="muted">{m.user.name} · {fmtTime(m.created_at)}</small>
            <div>{m.body}</div>
          </div>
        ))}
      </div>
      {isArchived ? (
        <small className="muted">Proyek sudah diarsipkan. Chat hanya dapat dibaca.</small>
      ) : (
        <form className="row wrap" onSubmit={send}>
          <input aria-label="Pesan chat" placeholder="Tulis pesan…" maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} style={{ flex: 1 }} />
          <button className="btn primary">Kirim</button>
        </form>
      )}
      {!isArchived && <small className="muted">Pesan diperbarui otomatis tiap 3 detik.</small>}
    </section>
  );
}
