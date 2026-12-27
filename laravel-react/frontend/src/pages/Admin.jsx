import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAsync, errorText } from '../hooks.js';

export default function Admin() {
  const { user } = useAuth();
  const toast = useToast();
  const users = useAsync(() => api('GET', '/admin/users'), []);
  const projects = useAsync(() => api('GET', '/admin/projects'), []);

  const update = async (id, payload) => {
    try {
      await api('PATCH', `/admin/users/${id}`, payload);
      toast('Akun diperbarui');
      users.reload();
    } catch (e) {
      toast(errorText(e), 'err');
    }
  };

  return (
    <div className="stack">
      <h1>Admin</h1>
      <p className="muted small">Admin mengelola akun saja. Persetujuan tugas tetap dilakukan oleh leader proyek.</p>

      <section className="card stack">
        <h2>Akun</h2>
        {users.loading && <p className="muted">Memuat…</p>}
        {users.error && <p className="error">{errorText(users.error)}</p>}
        <div className="table-wrap">
          <table data-testid="admin-users">
            <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Aktif</th></tr></thead>
            <tbody>
              {users.data?.data.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <select aria-label={`Peran ${u.name}`} value={u.role} disabled={u.id === user.id} onChange={(e) => update(u.id, { role: e.target.value })}>
                      <option value="user">Pengguna</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td>
                    <label className="check">
                      <input type="checkbox" aria-label={`Aktif ${u.name}`} checked={u.is_active} disabled={u.id === user.id} onChange={(e) => update(u.id, { is_active: e.target.checked })} />
                      {u.is_active ? 'Ya' : 'Nonaktif'}
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card stack">
        <h2>Daftar proyek (hanya baca)</h2>
        <ul className="list">
          {projects.data?.data.map((p) => (
            <li key={p.id}>{p.title} <span className="muted small">· {p.members.length} anggota · {p.done_count}/{p.tasks_count} selesai · {p.status === 'archived' ? 'Diarsipkan' : 'Aktif'}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
