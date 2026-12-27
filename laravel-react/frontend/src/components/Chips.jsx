import { PIN_LABEL, STATUS_LABEL } from '../format.js';

export function StatusChip({ status }) {
  return <span className={`chip status-${status}`}>{STATUS_LABEL[status] || status}</span>;
}

export function PinChip({ task }) {
  if (!task.pinned) return null;
  return <span className={`chip pin pin-${task.pin_reason}`}>📌 {PIN_LABEL[task.pin_reason]}</span>;
}

/**
 * Hitung tingkat urgensi deadline tugas:
 * - green (safe): masih senggang (> 3 hari lagi, tanpa deadline, atau sudah selesai)
 * - yellow (soon): mulai dekat deadline (1 - 3 hari lagi)
 * - red (urgent): tinggal hitungan jam (<= 1 hari / hari ini) atau sudah terlambat
 */
export function getTaskUrgency(task) {
  if (task.status === 'done') {
    return { level: 'done', label: 'Selesai', pct: 100 };
  }
  if (!task.deadline) {
    return { level: 'safe', label: 'Senggang', pct: 25 };
  }
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(task.deadline.length <= 10 ? `${task.deadline}T23:59:59` : task.deadline);
  const diffHours = (due.getTime() - Date.now()) / 3600000;

  if (task.is_late || diffHours <= 24) {
    return {
      level: 'urgent',
      label: task.is_late ? 'Terlambat' : 'Hitungan jam',
      pct: 100,
    };
  }
  if (diffHours <= 72) {
    return {
      level: 'soon',
      label: 'Dekat deadline',
      pct: 66,
    };
  }
  return {
    level: 'safe',
    label: 'Masih senggang',
    pct: 33,
  };
}

export function UrgencyBar({ task }) {
  const u = getTaskUrgency(task);
  return (
    <span className={`urgency-bar urgency-${u.level}`} title={`Prioritas: ${u.label}`} aria-label={`Prioritas: ${u.label}`}>
      <span className="urgency-fill" style={{ width: `${u.pct}%` }} />
    </span>
  );
}
