import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { useCart } from "../cart.jsx";

const NAV = {
  student: [
    ["/locations", "Dining"],
    ["/cart", "Cart"],
    ["/orders", "Orders"],
  ],
  dining_staff: [
    ["/staff/queue", "Order queue"],
    ["/staff/menu", "Menu"],
    ["/staff/inventory", "Inventory"],
  ],
  admin: [
    ["/admin/users", "Users"],
    ["/admin/locations", "Locations"],
    ["/admin/audit", "Audit log"],
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();
  return (
    <>
      <header className="topbar">
        <strong className="brand">Campus Dining</strong>
        <nav>
          {NAV[user.role].map(([to, label]) => (
            <NavLink key={to} to={to}>
              {label}
              {to === "/cart" && count > 0 ? ` (${count})` : ""}
            </NavLink>
          ))}
        </nav>
        <span className="who">{user.email}</span>
        <button className="ghost" onClick={() => { logout(); nav("/login"); }}>
          Sign out
        </button>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
