import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { time } from "../../format.js";
import { Async, StatusBadge } from "../../components/ui.jsx";

// Flow: Placed -> Preparing -> Ready -> Completed
const NEXT = {
  placed: ["preparing", "Start preparing"],
  preparing: ["ready", "Mark ready"],
  ready: ["completed", "Mark picked up"],
};

export default function OrderQueue() {
  const state = useLoad(api.queue, [], 5000);

  const advance = async (o) => {
    try { await api.setOrderStatus(o.id, NEXT[o.status][0]); state.reload(); } catch (e) { alert(e.message); }
  };

  const cancel = async (o) => {
    if (!window.confirm(`Cancel order #${o.id}? Stock will be restored.`)) return;
    try { await api.setOrderStatus(o.id, "canceled"); state.reload(); } catch (e) { alert(e.message); }
  };

  return (
    <>
      <h1>Order queue</h1>
      <Async state={state} empty="No open orders right now.">
        {(orders) => {
          const open = orders
            .filter((o) => NEXT[o.status])
            .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)); // oldest first
          if (open.length === 0) return <p className="muted">No open orders right now.</p>;
          return (
            <ul className="queue">
              {open.map((o) => (
                <li key={o.id} className={`card ticket s-${o.status}`}>
                  <header>
                    <strong>#{o.id}</strong>
                    <span className="muted">{time(o.createdAt)}</span>
                    <StatusBadge status={o.status} />
                  </header>
                  {o.studentName && <p className="muted">{o.studentName}</p>}
                  {o.items.length > 0 && (
                    <ul>
                      {o.items.map((it) => (
                        <li key={it.id}>
                          <strong>{it.quantity} ×</strong> {it.name || `Item ${it.id}`}
                          {it.notes && <em className="note"> — {it.notes}</em>}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button className="big" onClick={() => advance(o)}>{NEXT[o.status][1]}</button>
                  {(o.status === "placed" || o.status === "preparing") && (
                    <button className="ghost danger" onClick={() => cancel(o)}>Cancel order</button>
                  )}
                </li>
              ))}
            </ul>
          );
        }}
      </Async>
    </>
  );
}
