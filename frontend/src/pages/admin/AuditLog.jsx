import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { dateTime } from "../../format.js";
import { Async } from "../../components/ui.jsx";

const ACTIONS = [
  ["price_change", "Price change"],
  ["order_cancel", "Order cancellation"],
  ["inventory_adjust", "Inventory adjustment"],
  ["role_change", "Role change"],
];
const PAGE = 200; // the backend's default page size

export default function AuditLog() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState(""); // debounced copy of q
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setSearch(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  // Search and filters run in the database (GET /audit-log?q=&actionType=&from=&to=).
  const state = useLoad(() => api.auditLog({ q: search, actionType: action, from, to }), [search, action, from, to]);

  return (
    <>
      <h1>Audit log</h1>
      <div className="toolbar">
        <input type="search" placeholder="Search by user, record, or value" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the audit log" />
        <select value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filter by action">
          <option value="">All actions</option>
          {ACTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <Async state={state} empty="No log entries match.">
        {(rows) => (
          <>
            {rows.length >= PAGE && <p className="muted">Showing the latest {PAGE} entries. Narrow with search or dates to see others.</p>}
            <table>
              <thead><tr><th>When</th><th>Changed by</th><th>Action</th><th>Record</th><th>Old value</th><th>New value</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{dateTime(r.at)}</td>
                    <td>{r.changedBy}</td>
                    <td>{ACTIONS.find(([v]) => v === r.action)?.[1] || r.action}</td>
                    <td>{r.table} #{r.recordId}</td>
                    <td>{r.oldValue}</td>
                    <td>{r.newValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Async>
    </>
  );
}
