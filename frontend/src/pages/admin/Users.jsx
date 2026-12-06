import { useState } from "react";
import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { Async } from "../../components/ui.jsx";

const ROLES = [["student", "Student"], ["dining_staff", "Dining staff"], ["admin", "Admin"]];
const blank = { email: "", name: "", password: "", role: "student" };

export default function Users() {
  const state = useLoad(api.users, []);
  const [f, setF] = useState(blank);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function create(e) {
    e.preventDefault();
    setError("");
    try { await api.createUser(f); setF(blank); state.reload(); }
    catch (err) { setError(err.message); state.reload(); }
  }
  const run = async (fn) => { try { await fn(); state.reload(); } catch (e) { alert(e.message); } };

  return (
    <>
      <h1>User management</h1>
      <form onSubmit={create} className="card form-inline">
        <input type="email" placeholder="University email" value={f.email} onChange={set("email")} required />
        <input placeholder="Name" value={f.name} onChange={set("name")} required />
        <input type="password" placeholder="Temporary password (8+ characters)" value={f.password} onChange={set("password")} minLength={8} required />
        <select value={f.role} onChange={set("role")} aria-label="Role for the new account">
          {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button>Create account</button>
      </form>
      {error && <p className="error">{error}</p>}
      <Async state={state} empty="No users.">
        {(users) => (
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={u.active ? "" : "dim"}>
                  <td>{u.name}</td><td>{u.email}</td>
                  <td>
                    <select value={u.role} onChange={(e) => run(() => api.changeRole(u.id, e.target.value))} aria-label={`Role for ${u.email}`}>
                      {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </td>
                  <td>{u.active ? "Active" : "Deactivated"}</td>
                  <td>{u.active && <button className="ghost danger" onClick={() => window.confirm(`Deactivate ${u.email}?`) && run(() => api.deactivateUser(u.id))}>Deactivate</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Async>
    </>
  );
}
