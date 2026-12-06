import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../api.js";
import { useCart } from "../../cart.jsx";
import { money } from "../../format.js";

export default function Cart() {
  const { location, lines, setQuantity, setNotes, clear, total } = useCart();
  const nav = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (lines.length === 0)
    return (
      <>
        <h1>Your cart</h1>
        <p className="muted">Nothing here yet. <Link to="/locations">Pick a dining location</Link> to start an order.</p>
      </>
    );

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const order = await api.placeOrder({
        locationId: location.id,
        items: lines.map((l) => ({ menuItemId: l.item.id, quantity: l.quantity, notes: l.notes })),
      });
      clear();
      nav(`/orders/${order.id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Your cart</h1>
      <p className="muted">Ordering from {location.name}</p>
      <ul className="list">
        {lines.map(({ item, quantity, notes }) => (
          <li key={item.id} className="row cart-row">
            <div>
              <strong>{item.name}</strong>
              <input placeholder="Customization (e.g. no onions)" maxLength={255} value={notes} onChange={(e) => setNotes(item.id, e.target.value)} aria-label={`Notes for ${item.name}`} />
            </div>
            <div className="qty">
              <button className="ghost" onClick={() => setQuantity(item.id, quantity - 1)} aria-label="Decrease quantity">−</button>
              <span>{quantity}</span>
              <button className="ghost" onClick={() => setQuantity(item.id, quantity + 1)} aria-label="Increase quantity">+</button>
            </div>
            <span>{money(item.price * quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="total">Total: {money(total)}</p>
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button onClick={submit} disabled={busy}>Place order</button>
        <button className="ghost" onClick={clear}>Empty cart</button>
      </div>
    </>
  );
}
