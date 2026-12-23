import { PIN_LABEL, STATUS_LABEL } from '../format.js';

export function StatusChip({ status }) {
  return <span className={`chip status-${status}`}>{STATUS_LABEL[status] || status}</span>;
}

export function PinChip({ task }) {
  if (!task.pinned) return null;
  return <span className={`chip pin pin-${task.pin_reason}`}>📌 {PIN_LABEL[task.pin_reason]}</span>;
}
