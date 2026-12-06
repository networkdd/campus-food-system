import { useState } from "react";
import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { money } from "../../format.js";
import { Async } from "../../components/ui.jsx";

const blank = { name: "", category: "", price: "", quantity: "" };

export default function MenuManagement() {
  const locs = useLoad(api.locations, []);
  const [locationId, setLocationId] = useState("");
  const activeId = locationId || locs.data?.[0]?.id || "";
  const state = useLoad(() => (activeId ? api.menuItems(activeId) : Promise.resolve([])), [activeId]);

  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setError("");
    const body = { ...form, price: Number(form.price), locationId: activeId, quantity: form.quantity === "" || form.quantity === undefined ? 0 : Number(form.quantity) };
    if (!(body.price >= 0)) return setError("Enter a valid price.");
    try {
      editing ? await api.updateMenuItem(editing, body) : await api.createMenuItem(body);
      setForm(blank);
      setEditing(null);
      state.reload();
    } catch (err) { setError(err.message); }
  }
  const toggle = async (i) => {
    try { await api.setVisibility(i.id, !i.available); state.reload(); } catch (e) { setError(e.message); }
  };
  const edit = (i) => { setEditing(i.id); setForm({ name: i.name, category: i.category, price: i.price }); };

  return (
    <>
      <h1>Menu management</h1>
      <div className="toolbar">
        <label>Dining location
          <select value={activeId} onChange={(e) => { setLocationId(e.target.value); setEditing(null); setForm(blank); }}>
            {(locs.data || []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
      </div>
      <form onSubmit={save} className="card form-inline">
        <input placeholder="Item name" value={form.name} onChange={set("name")} required />
        <input placeholder="Category" value={form.category} onChange={set("category")} required />
        <input placeholder="Price" type="number" min="0" step="0.01" value={form.price} onChange={set("price")} required />
        {!editing && <input placeholder="Starting stock" type="number" min="0" step="1" value={form.quantity} onChange={set("quantity")} aria-label="Starting stock" />}
        <button disabled={!activeId}>{editing ? "Save changes" : "Add item"}</button>
        {editing && <button type="button" className="ghost" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}
      </form>
      {error && <p className="error">{error}</p>}
      <Async state={state} empty="No menu items for this location yet.">
        {(items) => (
          <table>
            <thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Status</th><th /></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className={i.available ? "" : "dim"}>
                  <td>{i.name}</td><td>{i.category}</td><td>{money(i.price)}</td>
                  <td>{i.available ? "Available" : "Hidden / out of stock"}</td>
                  <td className="actions">
                    <button className="ghost" onClick={() => edit(i)}>Edit</button>
                    <button className="ghost" onClick={() => toggle(i)}>{i.available ? "Hide" : "Show"}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Async>
    </>
  );
}
