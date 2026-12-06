const pool = require('../config/db');
const run = (conn) => conn || pool;

// locationIds: null = all locations, array = only those (empty array = nothing).
async function listAll({ locationIds, lowOnly = false } = {}, conn) {
  if (Array.isArray(locationIds) && locationIds.length === 0) return [];
  const where = [];
  const params = [];
  if (locationIds) { where.push('m.location_id IN (?)'); params.push(locationIds); }
  if (lowOnly) where.push('i.quantity <= i.low_stock_threshold');
  const [rows] = await run(conn).query(
    `SELECT i.item_id, m.name, m.category, m.location_id, i.quantity, i.low_stock_threshold
     FROM inventory i JOIN menu_items m ON m.item_id = i.item_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY i.quantity <= i.low_stock_threshold DESC, m.name`, params);
  return rows;
}

// forUpdate locks only the inventory row (OF i), never menu_items.
async function findByItemId(itemId, conn, { forUpdate = false } = {}) {
  const [rows] = await run(conn).execute(
    `SELECT i.item_id, i.quantity, i.low_stock_threshold, m.location_id, m.name
     FROM inventory i JOIN menu_items m ON m.item_id = i.item_id
     WHERE i.item_id = ?${forUpdate ? ' FOR UPDATE OF i' : ''}`, [itemId]);
  return rows[0] || null;
}

async function create(itemId, quantity = 0, lowStockThreshold = 5, conn) {
  await run(conn).execute(
    'INSERT INTO inventory (item_id, quantity, low_stock_threshold) VALUES (?, ?, ?)', [itemId, quantity, lowStockThreshold]);
}

async function setQuantity(itemId, quantity, conn) {
  await run(conn).execute('UPDATE inventory SET quantity = ? WHERE item_id = ?', [quantity, itemId]);
}

// Atomic: succeeds only if enough stock remains, so two orders can't both take the last unit.
async function decrement(itemId, qty, conn) {
  const [res] = await run(conn).execute(
    'UPDATE inventory SET quantity = quantity - ? WHERE item_id = ? AND quantity >= ?', [qty, itemId, qty]);
  return res.affectedRows === 1;
}

async function increment(itemId, qty, conn) {
  await run(conn).execute('UPDATE inventory SET quantity = quantity + ? WHERE item_id = ?', [qty, itemId]);
}

module.exports = { listAll, findByItemId, create, setQuantity, decrement, increment };

