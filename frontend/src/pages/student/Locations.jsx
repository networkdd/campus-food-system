import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { Async } from "../../components/ui.jsx";

export default function Locations() {
  const state = useLoad(api.locations, [], 60000);
  return (
    <>
      <h1>Dining locations</h1>
      <Async state={state} empty="No dining locations yet.">
        {(locs) => (
          <ul className="grid">
            {locs.map((l) => (
              <li key={l.id} className="card">
                <h2>{l.name}</h2>
                <p className="muted">{l.building}</p>
                <p><span className={`badge ${l.isOpen ? "s-ready" : "s-closed"}`}>{l.isOpen ? "Open now" : "Closed"}</span></p>
                <Link className="btn" to={`/locations/${l.id}`}>View menu</Link>
              </li>
            ))}
          </ul>
        )}
      </Async>
    </>
  );
}
