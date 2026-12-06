import { createContext, useContext, useMemo, useState } from "react";

const MAX_QTY = 20; // matches the backend limit per item
const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);

// The cart holds items from one dining location at a time.
export function CartProvider({ children }) {
  const [location, setLocation] = useState(null); // { id, name }
  const [lines, setLines] = useState([]); // { item, quantity, notes }

  const add = (loc, item) => {
    if (location && location.id !== loc.id) {
      if (!window.confirm(`Your cart has items from ${location.name}. Start a new cart for ${loc.name}?`)) return;
      setLines([]);
    }
    setLocation(loc);
    setLines((ls) => {
      const found = ls.find((l) => l.item.id === item.id);
      return found
        ? ls.map((l) => (l.item.id === item.id ? { ...l, quantity: Math.min(l.quantity + 1, MAX_QTY) } : l))
        : [...ls, { item, quantity: 1, notes: "" }];
    });
  };
  const setQuantity = (id, q) =>
    setLines((ls) => (q <= 0 ? ls.filter((l) => l.item.id !== id) : ls.map((l) => (l.item.id === id ? { ...l, quantity: Math.min(q, MAX_QTY) } : l))));
  const setNotes = (id, notes) => setLines((ls) => ls.map((l) => (l.item.id === id ? { ...l, notes } : l)));
  const clear = () => {
    setLines([]);
    setLocation(null);
  };

  const count = lines.reduce((n, l) => n + l.quantity, 0);
  const total = useMemo(() => lines.reduce((s, l) => s + l.quantity * l.item.price, 0), [lines]);

  return (
    <CartCtx.Provider value={{ location, lines, add, setQuantity, setNotes, clear, count, total }}>
      {children}
    </CartCtx.Provider>
  );
}
