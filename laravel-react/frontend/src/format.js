export const STATUS_LABEL = {
  todo: 'Belum dikerjakan',
  in_progress: 'Dikerjakan',
  submitted: 'Menunggu review',
  revision: 'Perlu revisi',
  done: 'Selesai',
};

export const PIN_LABEL = { overdue: 'Terlambat', due_soon: 'Segera' };

export function fmtDate(s) {
  if (!s) return '—';
  const d = new Date(s.length <= 10 ? s + 'T00:00:00' : s);
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtTime(s) {
  if (!s) return '';
  return new Date(s).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export const ROLE_LABEL = { leader: 'Leader', member: 'Anggota', admin: 'Admin', user: 'Pengguna' };
