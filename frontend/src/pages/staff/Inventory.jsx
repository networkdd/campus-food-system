import { useState } from "react";
import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { Async } from "../../components/ui.jsx";

function Adjust({ row, onDone }) {
  const [v, setV] = useState("");
  async function submit(e) {
    e.preventDefault();
    const q = Number(v);
    if (!Number.isInteger(q) || q < 0) return alert("Enter a whole number, 0 or higher.");
    try { await api.setInventory(row.id, q); setV(""); onDone(); } catch (err) { alert(err.message); }
  }
  return (
    <form onSubmit={submit} className="actions">
      <input type="number" min="0" step="1" placeholder="New quantity" value={v} onChange={(e) => setV(e.target.value)} aria-label={`New quantity for ${row.name}`} style={{ width: "8rem" }} />
      <button className="ghost">Update</button>
    </form>
  );
}

export default function Inventory() {
  const state = useLoad(api.inventory, [], 30000);
  return (
    <>
      <h1>Inventory</h1>
      <Async state={state} empty="No inventory records.">
        {(rows) => {
          const low = rows.filter((r) => r.quantity <= r.lowStockThreshold);
          return (
            <>
              {low.length > 0 && (
                <div className="alert" role="status">
                  <strong>{low.length} low-stock {low.length === 1 ? "item" : "items"}:</strong> {low.map((r) => r.name).join(", ")}
                </div>
              )}
              <table>
                <thead><tr><th>Item</th><th>In stock</th><th>Low-stock level</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {rows.map((r) => {
                    const isLow = r.quantity <= r.lowStockThreshold;
                    return (
                      <tr key={r.id} className={isLow ? "low" : ""}>
                        <td>{r.name}</td><td>{r.quantity}</td><td>{r.lowStockThreshold}</td>
                        <td>{r.quantity === 0 ? "Out of stock" : isLow ? "Low" : "OK"}</td>
                        <td><Adjust row={r} onDone={state.reload} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          );
        }}
      </Async>
    </>
  );
}
