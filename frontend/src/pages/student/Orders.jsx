import { Link, useParams } from "react-router-dom";
import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { dateTime, money, STATUSES, STATUS_LABEL } from "../../format.js";
import { Async, StatusBadge } from "../../components/ui.jsx";

// Students may cancel only while the order is still "Placed".
const cancelable = (o) => o.status === "placed";
const byNewest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

export function OrderHistory() {
  const state = useLoad(api.myOrders, [], 10000);
  const cancel = async (id) => {
    if (!window.confirm("Cancel this order?")) return;
    try { await api.cancelOrder(id); state.reload(); } catch (e) { alert(e.message); }
  };
  return (
    <>
      <h1>Your orders</h1>
      <Async state={state} empty="You haven’t placed any orders yet.">
        {(orders) => (
          <ul className="list">
            {[...orders].sort(byNewest).map((o) => (
              <li key={o.id} className="row">
                <div>
                  <Link to={`/orders/${o.id}`}><strong>{o.locationName || `Order #${o.id}`}</strong></Link>
                  <p className="muted">{dateTime(o.createdAt)}{o.total != null ? ` · ${money(o.total)}` : ""}</p>
                </div>
                <StatusBadge status={o.status} />
                {cancelable(o) ? <button className="ghost danger" onClick={() => cancel(o.id)}>Cancel</button> : <span />}
              </li>
            ))}
          </ul>
        )}
      </Async>
    </>
  );
}

export function OrderTracking() {
  const { id } = useParams();
  // No GET /orders/:id route, so find the order in /orders/my. Polls every 4s for live status.
  const state = useLoad(async () => {
    const orders = await api.myOrders();
    const o = orders.find((x) => String(x.id) === String(id));
    if (!o) throw new Error("Order not found.");
    return o;
  }, [id], 4000);

  const cancel = async () => {
    if (!window.confirm("Cancel this order?")) return;
    try { await api.cancelOrder(id); state.reload(); } catch (e) { alert(e.message); }
  };

  return (
    <>
      <p><Link to="/orders">← All orders</Link></p>
      <Async state={state}>
        {(o) => {
          const step = o.status === "completed" ? STATUSES.length : STATUSES.indexOf(o.status);
          return (
            <>
              <h1>{o.locationName ? `Order from ${o.locationName}` : `Order #${o.id}`}</h1>
              {o.status === "canceled" ? (
                <p><StatusBadge status="canceled" /></p>
              ) : (
                <ol className="steps" aria-label="Order status">
                  {STATUSES.map((s, i) => (
                    <li key={s} className={i <= step ? "done" : ""} aria-current={s === o.status ? "step" : undefined}>
                      {STATUS_LABEL[s]}
                    </li>
                  ))}
                </ol>
              )}
              {o.status === "completed" && <p className="muted">Picked up. Enjoy your meal.</p>}
              {o.items.length > 0 && (
                <ul className="list">
                  {o.items.map((it) => (
                    <li key={it.id} className="row">
                      <div>
                        <strong>{it.quantity} × {it.name || `Item ${it.id}`}</strong>
                        {it.notes && <p className="muted">{it.notes}</p>}
                      </div>
                      <span>{money(it.price * it.quantity)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {o.total != null && <p className="total">Total: {money(o.total)}</p>}
              {cancelable(o) && <button className="ghost danger" onClick={cancel}>Cancel order</button>}
            </>
          );
        }}
      </Async>
    </>
  );
}
