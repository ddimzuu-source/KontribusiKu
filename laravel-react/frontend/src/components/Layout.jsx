import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { fmtTime } from '../format.js';

function Bell() {
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const lastUnread = useRef(0);
  const primed = useRef(false);

  const load = async () => {
    try {
      const r = await api('GET', '/notifications');
      setItems(r.data);
      if (primed.current && r.unread > lastUnread.current) toast('Ada notifikasi baru');
      lastUnread.current = r.unread;
      primed.current = true;
      setUnread(r.unread);
    } catch {
      /* diam saat gagal, coba lagi di siklus berikutnya */
    }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.read_at) {
      await api('POST', `/notifications/${n.id}/read`).catch(() => {});
    }
    load();
    if (n.link) navigate(n.link);
  };

  const readAll = async () => {
    await api('POST', '/notifications/read-all').catch(() => {});
    load();
  };

  return (
    <div className="bell">
      <button className="btn ghost" aria-label="Notifikasi" aria-expanded={open} onClick={() => setOpen(!open)}>
        🔔{unread > 0 && <span className="badge" data-testid="unread-count">{unread}</span>}
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="row between">
            <strong>Notifikasi</strong>
            <button className="btn ghost small" onClick={readAll}>Tandai semua dibaca</button>
          </div>
          {items.length === 0 && <p className="muted">Belum ada notifikasi.</p>}
          <ul className="notif-list">
            {items.map((n) => (
              <li key={n.id} className={n.read_at ? '' : 'unread'}>
                <button className="link-btn" onClick={() => openItem(n)}>
                  <span>{n.title}</span>
                  {n.body && <small>{n.body}</small>}
                  <small className="muted">{fmtTime(n.created_at)}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const doLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">KontribusiKu</div>
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/tugas">Tugas</NavLink>
          <NavLink to="/proyek">Proyek</NavLink>
          <NavLink to="/laporan">Laporan</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <span className="muted">Halo, <strong>{user?.name}</strong> <span className="chip">{user?.role === 'admin' ? 'Admin' : 'Pengguna'}</span></span>
          <div className="row">
            <Bell />
            <button className="btn ghost" onClick={doLogout}>Keluar</button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
