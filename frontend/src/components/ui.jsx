import { STATUS_LABEL } from "../format.js";

export const StatusBadge = ({ status }) => <span className={`badge s-${status}`}>{STATUS_LABEL[status] || status}</span>;

export function Async({ state, children, empty }) {
  if (state.loading && !state.data) return <p className="muted">Loading…</p>;
  if (state.error) return <p className="error">{state.error}</p>;
  if (Array.isArray(state.data) && state.data.length === 0 && empty) return <p className="muted">{empty}</p>;
  return children(state.data);
}
