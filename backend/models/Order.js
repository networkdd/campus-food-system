const pool = require('../config/db');
const run = (conn) => conn || pool;

async function create({ userId, locationId }, conn) {
  const [res] = await run(conn).execute('INSERT INTO orders (user_id, location_id) VALUES (?, ?)', [userId, locationId]);
  return res.insertId;
}

async function addItem({ orderId, itemId, quantity, price, note }, conn) {
  await run(conn).execute(
    'INSERT INTO order_items (order_id, item_id, quantity, price_at_purchase, customization_note) VALUES (?, ?, ?, ?, ?)',
    [orderId, itemId, quantity, price, note]);
}

async function findById(id, conn, { forUpdate = false } = {}) {
  const [rows] = await run(conn).execute(
    `SELECT order_id, user_id, location_id, status, created_at FROM orders WHERE order_id = ?${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
  return rows[0] || null;
}

async function setStatus(id, status, conn) {
  await run(conn).execute('UPDATE orders SET status = ? WHERE order_id = ?', [status, id]);
}

async function getItems(orderId, conn) {
  const [rows] = await run(conn).execute('SELECT item_id, quantity FROM order_items WHERE order_id = ?', [orderId]);
  return rows;
}

// Adds `items` and `total` to each order row (one extra query for all orders).
async function attachItems(orders) {
  if (orders.length === 0) return orders;
  const [rows] = await pool.query(
    `SELECT oi.order_id, oi.item_id, m.name, oi.quantity, oi.price_at_purchase, oi.customization_note
     FROM order_items oi JOIN menu_items m ON m.item_id = oi.item_id
     WHERE oi.order_id IN (?) ORDER BY m.name`, [orders.map((o) => o.order_id)]);
  const byOrder = new Map();
  for (const r of rows) {
    if (!byOrder.has(r.order_id)) byOrder.set(r.order_id, []);
    byOrder.get(r.order_id).push({
      item_id: r.item_id, name: r.name, quantity: r.quantity,
      price_at_purchase: r.price_at_purchase, customization_note: r.customization_note,
    });
  }
  return orders.map((o) => {
    const items = byOrder.get(o.order_id) || [];
    const cents = items.reduce((s, i) => s + Math.round(Number(i.price_at_purchase) * 100) * i.quantity, 0);
    return { ...o, items, total: cents / 100 };
  });
}

async function listByUser(userId) {
  const [rows] = await pool.execute(
    `SELECT o.order_id, o.location_id, l.name AS location_name, o.status, o.created_at
     FROM orders o JOIN dining_locations l ON l.location_id = o.location_id
     WHERE o.user_id = ? ORDER BY o.created_at DESC, o.order_id DESC`, [userId]);
  return attachItems(rows);
}

// Open orders, oldest first. locationIds: null = all, array = only those.
async function listQueue(locationIds) {
  if (Array.isArray(locationIds) && locationIds.length === 0) return [];
  const [rows] = await pool.query(
    `SELECT o.order_id, o.location_id, l.name AS location_name, u.name AS student_name, o.status, o.created_at
     FROM orders o
     JOIN dining_locations l ON l.location_id = o.location_id
     JOIN users u ON u.user_id = o.user_id
     WHERE o.status IN ('Placed','Preparing','Ready') ${locationIds ? 'AND o.location_id IN (?)' : ''}
     ORDER BY o.created_at ASC, o.order_id ASC`, locationIds ? [locationIds] : []);
  return attachItems(rows);
}

module.exports = { create, addItem, findById, setStatus, getItems, listByUser, listQueue };

