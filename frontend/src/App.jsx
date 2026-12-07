import { Navigate, Route, Routes } from "react-router-dom";
import { homeFor, useAuth } from "./auth.jsx";
import Layout from "./components/Layout.jsx";
import Auth from "./pages/Auth.jsx";
import Locations from "./pages/student/Locations.jsx";
import Menu from "./pages/student/Menu.jsx";
import Cart from "./pages/student/Cart.jsx";
import { OrderHistory, OrderTracking } from "./pages/student/Orders.jsx";
import OrderQueue from "./pages/staff/OrderQueue.jsx";
import MenuManagement from "./pages/staff/MenuManagement.jsx";
import Inventory from "./pages/staff/Inventory.jsx";
import Users from "./pages/admin/Users.jsx";
import LocationsAdmin from "./pages/admin/LocationsAdmin.jsx";
import AuditLog from "./pages/admin/AuditLog.jsx";

// Wraps a group of routes: must be signed in with one of the allowed roles.
function RequireRole({ roles, children }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted page">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

const Guard = ({ roles, el }) => <RequireRole roles={roles}>{el}</RequireRole>;

export default function App() {
  const { user, ready } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />

      <Route element={<Guard roles={["student", "dining_staff", "admin"]} el={<Layout />} />}>
        <Route path="/locations" element={<Guard roles={["student"]} el={<Locations />} />} />
        <Route path="/locations/:id" element={<Guard roles={["student"]} el={<Menu />} />} />
        <Route path="/cart" element={<Guard roles={["student"]} el={<Cart />} />} />
        <Route path="/orders" element={<Guard roles={["student"]} el={<OrderHistory />} />} />
        <Route path="/orders/:id" element={<Guard roles={["student"]} el={<OrderTracking />} />} />

        <Route path="/staff/queue" element={<Guard roles={["dining_staff"]} el={<OrderQueue />} />} />
        <Route path="/staff/menu" element={<Guard roles={["dining_staff"]} el={<MenuManagement />} />} />
        <Route path="/staff/inventory" element={<Guard roles={["dining_staff"]} el={<Inventory />} />} />

        <Route path="/admin/users" element={<Guard roles={["admin"]} el={<Users />} />} />
        <Route path="/admin/locations" element={<Guard roles={["admin"]} el={<LocationsAdmin />} />} />
        <Route path="/admin/audit" element={<Guard roles={["admin"]} el={<AuditLog />} />} />
      </Route>

      <Route path="*" element={ready ? <Navigate to={user ? homeFor(user.role) : "/login"} replace /> : null} />
    </Routes>
  );
}
