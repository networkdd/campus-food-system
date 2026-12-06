import { useState } from "react";
import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { Async } from "../../components/ui.jsx";

const blank = { name: "", building: "", opensAt: "08:00", closesAt: "20:00" };

export default function LocationsAdmin() {
  const state = useLoad(api.locations, []);
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    setError("");
    try {
      editing ? await api.updateLocation(editing, f) : await api.createLocation(f);
      setF(blank); setEditing(null); state.reload();
    } catch (err) { setError(err.message); }
  }
  const edit = (l) => { setEditing(l.id); setF({ name: l.name, building: l.building, opensAt: l.opensAt, closesAt: l.closesAt }); };

  return (
    <>
      <h1>Location management</h1>
      <form onSubmit={save} className="card form-inline">
        <input placeholder="Location name" value={f.name} onChange={set("name")} required />
        <input placeholder="Building" value={f.building} onChange={set("building")} required />
        <label>Opens<input type="time" value={f.opensAt} onChange={set("opensAt")} required /></label>
        <label>Closes<input type="time" value={f.closesAt} onChange={set("closesAt")} required /></label>
        <button>{editing ? "Save changes" : "Add location"}</button>
        {editing && <button type="button" className="ghost" onClick={() => { setEditing(null); setF(blank); }}>Cancel</button>}
      </form>
      {error && <p className="error">{error}</p>}
      <Async state={state} empty="No locations yet.">
        {(locs) => (
          <table>
            <thead><tr><th>Name</th><th>Building</th><th>Hours</th><th /></tr></thead>
            <tbody>
              {locs.map((l) => (
                <tr key={l.id}>
                  <td>{l.name}</td><td>{l.building}</td><td>{l.opensAt}–{l.closesAt}</td>
                  <td><button className="ghost" onClick={() => edit(l)}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Async>
    </>
  );
}
