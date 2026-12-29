import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { fmtTime } from '../format.js';
import logoParamadina from '../assets/logo-paramadina.png';
import WelcomeIntro from './WelcomeIntro.jsx';

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const AVATAR_PALETTES = [
  'linear-gradient(135deg, #346a98 0%, #5a9bd4 100%)',
  'linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%)',
  'linear-gradient(135deg, #0d9488 0%, #2dd4bf 100%)',
  'linear-gradient(135deg, #ea580c 0%, #fb923c 100%)',
  'linear-gradient(135deg, #db2777 0%, #f472b6 100%)',
  'linear-gradient(135deg, #2563eb 0%, #60a5fa 100%)',
  'linear-gradient(135deg, #16a34a 0%, #4ade80 100%)',
  'linear-gradient(135deg, #d97706 0%, #fbbf24 100%)',
  'linear-gradient(135deg, #4f46e5 0%, #818cf8 100%)',
  'linear-gradient(135deg, #e11d48 0%, #fb7185 100%)',
  'linear-gradient(135deg, #0891b2 0%, #22d3ee 100%)',
  'linear-gradient(135deg, #65a30d 0%, #a3e635 100%)',
];

export function avatarColor(name = '') {
  const str = String(name).trim().toLowerCase() || 'user';
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return AVATAR_PALETTES[(hash >>> 0) % AVATAR_PALETTES.length];
}

export function UserAvatar({ name = '', size = '', title }) {
  const cls = `avatar user-avatar${size ? ` ${size}` : ''}`;
  return (
    <span
      className={cls}
      style={{ background: avatarColor(name) }}
      title={title ?? name}
      aria-label={name || 'User avatar'}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 12a4.2 4.2 0 1 0-4.2-4.2A4.2 4.2 0 0 0 12 12Zm0 2.2c-4.2 0-7.6 2.2-7.6 4.9V20h15.2v-.9c0-2.7-3.4-4.9-7.6-4.9Z" />
      </svg>
    </span>
  );
}

function Icon({ name }) {
  const p = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (name) {
    case 'home': return <svg {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" /></svg>;
    case 'folder': return <svg {...p}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>;
    case 'check': return <svg {...p}><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>;
    case 'chart': return <svg {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>;
    case 'shield': return <svg {...p}><path d="M12 3l7 4v5c0 4.5-3 8-7 9-4-1-7-4.5-7-9V7l7-4z" /></svg>;
    case 'bell': return <svg {...p}><path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>;
    case 'search': return <svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
    case 'logout': return <svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></svg>;
    case 'panel': return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></svg>;
    case 'chevron': return <svg {...p}><path d="m9 18 6-6-6-6" /></svg>;
    case 'archive': return <svg {...p}><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" /><path d="M10 12h4" /></svg>;
    default: return null;
  }
}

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
      <button className="icon-btn" aria-label="Notifikasi" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="bell" />
        {unread > 0 && <span className="badge" data-testid="unread-count">{unread}</span>}
      </button>
      {open && (
        <div className="dropdown" role="menu">
          <div className="row between">
            <strong>Notifikasi</strong>
            <button className="btn ghost small" onClick={readAll}>Tandai semua dibaca</button>
          </div>
          {items.length === 0 && <p className="muted small" style={{ margin: 0 }}>Belum ada notifikasi.</p>}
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

function getBreadcrumbs(pathname) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 0) return [{ label: 'Dashboard' }];
  if (parts[0] === 'proyek') {
    return parts[1]
      ? [{ label: 'Proyek', to: '/proyek' }, { label: `Proyek #${parts[1]}` }]
      : [{ label: 'Proyek' }];
  }
  if (parts[0] === 'tugas') {
    return parts[1]
      ? [{ label: 'Tugas', to: '/tugas' }, { label: `Tugas #${parts[1]}` }]
      : [{ label: 'Tugas' }];
  }
  if (parts[0] === 'laporan') return [{ label: 'Laporan' }];
  if (parts[0] === 'admin') return [{ label: 'Admin' }];
  return [{ label: 'Dashboard' }];
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [q, setQ] = useState('');
  const [projects, setProjects] = useState([]);
  const [reloadTick, setReloadTick] = useState(0);

  // Halaman proyek mengirim sinyal ini setelah arsip/aktifkan, supaya sidebar ikut diperbarui.
  useEffect(() => {
    const onChanged = () => setReloadTick((n) => n + 1);
    window.addEventListener('kk:projects-changed', onChanged);
    return () => window.removeEventListener('kk:projects-changed', onChanged);
  }, []);

  useEffect(() => {
    let alive = true;
    api('GET', '/projects')
      .then((r) => alive && setProjects(r.data ?? []))
      .catch(() => {});
    return () => { alive = false; };
  }, [pathname, reloadTick]);

  const { activeProjects, archivedProjects } = useMemo(() => {
    const query = q.trim().toLowerCase();
    const matched = projects.filter((p) => !query || p.title.toLowerCase().includes(query));
    return {
      activeProjects: matched.filter((p) => p.status !== 'archived'),
      archivedProjects: matched.filter((p) => p.status === 'archived'),
    };
  }, [projects, q]);

  const doLogout = async () => {
    await logout();
    navigate('/login');
  };

  const crumbs = getBreadcrumbs(pathname);

  return (
    <div className={`app${collapsed ? ' sidebar-collapsed' : ''}`}>
      <WelcomeIntro />
      {/* Single Collapsible Sidebar */}
      <aside className="sidebar" aria-label="Navigasi utama">
        <div className="sidebar-top">
          {collapsed ? (
            <button
              className="rail-brand"
              title="Perluas sidebar"
              aria-label="Perluas sidebar"
              onClick={() => setCollapsed(false)}
            >
              K
            </button>
          ) : (
            <div className="sidebar-brand">
              <img src={logoParamadina} alt="Universitas Paramadina" className="sidebar-logo" />
              <div className="sidebar-brand-row">
                <strong>KontribusiKu</strong>
                <span className="chip">{user?.role === 'admin' ? 'Admin' : 'Tim'}</span>
              </div>
            </div>
          )}
          <button
            className="sidebar-toggle"
            title={collapsed ? 'Perluas sidebar' : 'Perkecil sidebar'}
            aria-label={collapsed ? 'Perluas sidebar' : 'Perkecil sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((c) => !c)}
          >
            <Icon name="panel" />
          </button>
        </div>

        {!collapsed && (
          <div className="tree-search">
            <Icon name="search" />
            <input
              type="search"
              placeholder="Cari proyek..."
              aria-label="Cari proyek di sidebar"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        )}

        <nav className="sidebar-scroll" aria-label="Menu halaman">
          {!collapsed && (
            <div className="tree-section-label">
              <span>Pages</span>
            </div>
          )}
          <ul className="tree-list">
            <li>
              <NavLink to="/" end className={({ isActive }) => `tree-link${isActive ? ' active' : ''}`} title="Dashboard">
                <Icon name="home" />
                {!collapsed && <span className="name">Dashboard</span>}
              </NavLink>
            </li>
            <li>
              <NavLink to="/tugas" className={({ isActive }) => `tree-link${isActive ? ' active' : ''}`} title="Tugas">
                <Icon name="check" />
                {!collapsed && <span className="name">Tugas</span>}
              </NavLink>
            </li>
            <li>
              <NavLink to="/proyek" end className={({ isActive }) => `tree-link${isActive ? ' active' : ''}`} title="Proyek">
                <Icon name="folder" />
                {!collapsed && <span className="name">Proyek</span>}
              </NavLink>
            </li>
            <li>
              <NavLink to="/laporan" className={({ isActive }) => `tree-link${isActive ? ' active' : ''}`} title="Laporan">
                <Icon name="chart" />
                {!collapsed && <span className="name">Laporan</span>}
              </NavLink>
            </li>
            {user?.role === 'admin' && (
              <li>
                <NavLink to="/admin" className={({ isActive }) => `tree-link${isActive ? ' active' : ''}`} title="Admin">
                  <Icon name="shield" />
                  {!collapsed && <span className="name">Admin</span>}
                </NavLink>
              </li>
            )}
          </ul>

          {!collapsed && (
            <div style={{ marginTop: 14 }}>
              <div className="tree-section-label">
                <span>Proyek</span>
                <span>{activeProjects.length}</span>
              </div>
              <ul className="tree-list">
                {activeProjects.map((p) => (
                  <li key={p.id}>
                    <NavLink to={`/proyek/${p.id}`} className={({ isActive }) => `tree-link${isActive ? ' active' : ''}`}>
                      <Icon name="folder" />
                      <span className="name">{p.title}</span>
                      <span className="tree-count">{p.tasks_count}</span>
                    </NavLink>
                  </li>
                ))}
                {activeProjects.length === 0 && (
                  <li className="muted small" style={{ padding: '6px 8px' }}>Tidak ada proyek aktif.</li>
                )}
              </ul>

              <button
                type="button"
                className={`tree-archive-toggle${showArchive ? ' open' : ''}`}
                aria-expanded={showArchive}
                onClick={() => setShowArchive((v) => !v)}
              >
                <Icon name="archive" />
                <span className="name">Arsip</span>
                <span className="tree-count">{archivedProjects.length}</span>
                <span className="tree-chevron" aria-hidden="true">
                  <Icon name="chevron" />
                </span>
              </button>

              {showArchive && (
                <ul className="tree-list tree-sublist">
                  {archivedProjects.map((p) => (
                    <li key={p.id}>
                      <NavLink to={`/proyek/${p.id}`} className={({ isActive }) => `tree-link${isActive ? ' active' : ''}`}>
                        <Icon name="folder" />
                        <span className="name">{p.title}</span>
                        <span className="tree-count">{p.tasks_count}</span>
                      </NavLink>
                    </li>
                  ))}
                  {archivedProjects.length === 0 && (
                    <li className="muted small" style={{ padding: '5px 8px' }}>Belum ada arsip.</li>
                  )}
                </ul>
              )}
            </div>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user" title={user?.name ?? ''}>
            <UserAvatar name={user?.name} />
            {!collapsed && (
              <div className="sidebar-user-meta">
                <strong>{user?.name}</strong>
                <span>{user?.role === 'admin' ? 'Admin' : 'Anggota Tim'}</span>
              </div>
            )}
          </div>
          <button className="tree-link logout-link" onClick={doLogout} title="Keluar" aria-label="Keluar">
            <Icon name="logout" />
            {!collapsed && <span className="name">Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main">
        <header className="topbar">
          <div className="breadcrumbs" aria-label="Breadcrumb">
            {crumbs.map((c, idx) => (
              <span key={c.label} className="row" style={{ gap: 7 }}>
                {idx > 0 && <span className="sep">/</span>}
                {c.to ? <Link to={c.to}>{c.label}</Link> : <span className="current">{c.label}</span>}
              </span>
            ))}
          </div>

          <div className="topbar-actions">
            <Bell />
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
