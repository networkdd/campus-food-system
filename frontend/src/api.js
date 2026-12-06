// All backend calls live here. Routes match backend/server.js and backend/routes/*.
// Response rows (snake_case, from the schema) are mapped to the camelCase shapes the UI uses.
// Request and response shapes match backend/controllers (snake_case on the wire).
const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

let token = localStorage.getItem("token");
export function setToken(t) {
  token = t;
  if (t) localStorage.setItem("token", t);
  else localStorage.removeItem("token");
}

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401 && token) {
    setToken(null);
    localStorage.removeItem("user");
    window.location.assign("/login");
  }
  if (!res.ok) throw new Error(data?.message || data?.error || `Request failed (${res.status})`);
  return data;
}

// ---------- mappers ----------
const hhmm = (t) => String(t || "").slice(0, 5);
const toMin = (t) => { const [h, m] = String(t).split(":"); return Number(h) * 60 + Number(m); };
function isOpenNow(open, close) {
  const d = new Date();
  const cur = d.getHours() * 60 + d.getMinutes();
  const o = toMin(open), c = toMin(close);
  return o <= c ? cur >= o && cur < c : cur >= o || cur < c; // handles hours past midnight
}

export const userFrom = (r) => ({ id: r.user_id ?? r.id, name: r.name, email: r.email, role: r.role });

export function decodeJwt(t) {
  try {
    return JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return {};
  }
}

const location = (r) => ({
  id: r.location_id,
  name: r.name,
  building: r.building,
  opensAt: hhmm(r.opening_time),
  closesAt: hhmm(r.closing_time),
  // The server decides open/closed in the campus time zone; fall back to the browser clock if absent.
  isOpen: typeof r.is_open === "boolean" ? r.is_open : isOpenNow(r.opening_time, r.closing_time),
});

const menuItem = (r) => ({
  id: r.item_id,
  locationId: r.location_id,
  name: r.name,
  category: r.category || "Other",
  price: Number(r.price),
  available: !!r.is_available,
});

const order = (r) => {
  const items = (r.items || []).map((i) => ({
    id: i.item_id,
    name: i.name || i.item_name,
    quantity: i.quantity,
    price: Number(i.price_at_purchase ?? i.price ?? 0),
    notes: i.customization_note,
  }));
  return {
    id: r.order_id,
    locationId: r.location_id,
    locationName: r.location_name,
    studentName: r.student_name || r.user_name,
    status: String(r.status).toLowerCase(), // placed | preparing | ready | completed | canceled
    createdAt: r.created_at,
    items,
    total: r.total != null ? Number(r.total) : items.length ? items.reduce((s, i) => s + i.price * i.quantity, 0) : null,
  };
};

const qs = (p) => {
  const s = new URLSearchParams(Object.entries(p).filter(([, v]) => v)).toString();
  return s ? `?${s}` : "";
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (fn) => (rows) => rows.map(fn);

export const api = {
  // auth: POST /users/login, /users/register (no /me route: user comes from the login response or the JWT)
  async login(email, password) {
    const res = await request("/users/login", { method: "POST", body: { email, password } });
    return { token: res.token, user: userFrom(res.user || decodeJwt(res.token)) };
  },
  async register(email, password, name) {
    const res = await request("/users/register", { method: "POST", body: { name, email, password } });
    if (!res.token) return api.login(email, password); // if register doesn't return a token, sign in right after
    return { token: res.token, user: userFrom(res.user || decodeJwt(res.token)) };
  },

  // locations: GET/POST /locations, PUT /locations/:id
  locations: () => request("/locations").then(list(location)),
  createLocation: (l) =>
    request("/locations", { method: "POST", body: { name: l.name, building: l.building, opening_time: l.opensAt, closing_time: l.closesAt } }),
  updateLocation: (id, l) =>
    request(`/locations/${id}`, { method: "PUT", body: { name: l.name, building: l.building, opening_time: l.opensAt, closing_time: l.closesAt } }),

  // menu: GET /menu-items?locationId=, POST, PUT /:id, PATCH /:id/visibility
  menuItems: (locationId) => request(`/menu-items?locationId=${locationId}`).then(list(menuItem)),
  createMenuItem: (i) =>
    request("/menu-items", { method: "POST", body: { location_id: i.locationId, name: i.name, category: i.category, price: i.price, quantity: i.quantity } }),
  updateMenuItem: (id, i) =>
    request(`/menu-items/${id}`, { method: "PUT", body: { name: i.name, category: i.category, price: i.price } }),
  setVisibility: (id, available) =>
    request(`/menu-items/${id}/visibility`, { method: "PATCH", body: { is_available: available } }),

  // orders: POST /orders, GET /orders/my, GET /orders/queue, PATCH /orders/:id/status, PATCH /orders/:id/cancel
  placeOrder: (o) =>
    request("/orders", {
      method: "POST",
      body: {
        location_id: o.locationId,
        items: o.items.map((i) => ({ item_id: i.menuItemId, quantity: i.quantity, customization_note: i.notes || null })),
      },
    }),
  myOrders: () => request("/orders/my").then(list(order)),
  queue: () => request("/orders/queue").then(list(order)),
  setOrderStatus: (id, status) => request(`/orders/${id}/status`, { method: "PATCH", body: { status: cap(status) } }),
  cancelOrder: (id) => request(`/orders/${id}/cancel`, { method: "PATCH" }),

  // inventory: GET /inventory, PATCH /inventory/:itemId
  inventory: () =>
    request("/inventory").then(
      list((r) => ({
        id: r.item_id,
        name: r.name || r.item_name || `Item ${r.item_id}`,
        quantity: r.quantity,
        lowStockThreshold: r.low_stock_threshold,
      }))
    ),
  setInventory: (itemId, quantity) => request(`/inventory/${itemId}`, { method: "PATCH", body: { quantity } }),

  // users: GET /users, PATCH /users/:id/role, PATCH /users/:id/deactivate
  users: () =>
    request("/users").then(list((r) => ({ id: r.user_id, name: r.name, email: r.email, role: r.role, active: !!r.is_active }))),
  // Register always makes a student; an admin-chosen role is applied right after (and audit-logged).
  async createUser(u) {
    const res = await request("/users/register", { method: "POST", body: { name: u.name, email: u.email, password: u.password } });
    if (u.role && u.role !== "student") await api.changeRole(res.user.user_id, u.role);
    return res;
  },
  changeRole: (id, role) => request(`/users/${id}/role`, { method: "PATCH", body: { role } }),
  deactivateUser: (id) => request(`/users/${id}/deactivate`, { method: "PATCH" }),

  // audit log: GET /audit-log
  auditLog: ({ q, actionType, from, to } = {}) =>
    request(`/audit-log${qs({ q, actionType, from, to })}`).then(
      list((r) => ({
        id: r.log_id,
        changedBy: r.changed_by_name || r.changed_by_email || `User ${r.changed_by}`,
        action: r.action_type,
        table: r.table_name,
        recordId: r.record_id,
        oldValue: r.old_value,
        newValue: r.new_value,
        at: r.changed_at,
      }))
    ),
};
