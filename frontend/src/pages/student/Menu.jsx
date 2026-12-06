import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api.js";
import { useLoad } from "../../hooks.js";
import { useCart } from "../../cart.jsx";
import { money } from "../../format.js";
import { Async } from "../../components/ui.jsx";

export default function Menu() {
  const { id } = useParams();
  const state = useLoad(
    async () => {
      const [locs, items] = await Promise.all([api.locations(), api.menuItems(id)]);
      return { location: locs.find((l) => String(l.id) === String(id)) || { id, name: "Menu" }, items };
    },
    [id],
    30000
  );
  const { add } = useCart();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");

  const items = state.data?.items || [];
  const open = state.data?.location?.isOpen !== false;
  const categories = useMemo(() => ["All", ...new Set(items.map((i) => i.category))], [items]);
  const shown = items.filter(
    (i) => (cat === "All" || i.category === cat) && i.name.toLowerCase().includes(q.trim().toLowerCase())
  );

  return (
    <>
      <p><Link to="/locations">← All locations</Link></p>
      <h1>{state.data?.location?.name || "Menu"}</h1>
      {!open && <p className="alert" role="status">This location is closed right now. You can browse the menu, but ordering opens when it does.</p>}
      <div className="toolbar">
        <input type="search" placeholder="Search the menu" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the menu" />
        <div className="chips" role="group" aria-label="Category">
          {categories.map((c) => (
            <button key={c} className={c === cat ? "chip on" : "chip"} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
      </div>
      <Async state={state}>
        {() =>
          shown.length === 0 ? (
            <p className="muted">No items match.</p>
          ) : (
            <ul className="list">
              {shown.map((i) => (
                <li key={i.id} className={`row ${i.available ? "" : "disabled"}`}>
                  <div>
                    <strong>{i.name}</strong>
                    <p className="muted">{i.category}</p>
                    {!i.available && <span className="badge s-closed">Out of stock</span>}
                  </div>
                  <span>{money(i.price)}</span>
                  <button disabled={!i.available || !open} onClick={() => add(state.data.location, i)}>Add to cart</button>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
    </>
  );
}
