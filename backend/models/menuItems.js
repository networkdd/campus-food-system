const pool = require('../config/db');
const run = (conn) => conn || pool;

// Students see unavailable items too (the UI shows them disabled).
async function list({ locationId, locationIds, search, category } = {}, conn) {
  if (Array.isArray(locationIds) && locationIds.length === 0) return [];
  const where = [];
  const params = [];
  if (Array.isArray(locationIds)) { where.push('location_id IN (?)'); params.push(locationIds); }
  else if (locationId) { where.push('location_id = ?'); params.push(locationId); }
  if (category) { where.push('category = ?'); params.push(category); }
  if (search) { where.push('name LIKE ?'); params.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`); }
  const [rows] = await run(conn).query(
    `SELECT item_id, location_id, name, category, price, is_available
     FROM menu_items ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY category, name`, params);
  return rows;
}

async function findById(id, conn, { forUpdate = false } = {}) {
  const [rows] = await run(conn).execute(
    `SELECT item_id, location_id, name, category, price, is_available FROM menu_items WHERE item_id = ?${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
  return rows[0] || null;
}

// Locks the rows in ascending id order (consistent lock order avoids deadlocks between orders).
async function findManyForUpdate(ids, conn) {
  const [rows] = await conn.query(
    'SELECT item_id, location_id, name, price, is_available FROM menu_items WHERE item_id IN (?) ORDER BY item_id FOR UPDATE', [ids]);
  return rows;
}

async function create({ locationId, name, category, price, isAvailable }, conn) {
  const [res] = await run(conn).execute(
    'INSERT INTO menu_items (location_id, name, category, price, is_available) VALUES (?, ?, ?, ?, ?)',
    [locationId, name, category, price, isAvailable]);
  return res.insertId;
}

async function update(id, { name, category, price }, conn) {
  await run(conn).execute('UPDATE menu_items SET name = ?, category = ?, price = ? WHERE item_id = ?', [name, category, price, id]);
}

async function setAvailable(id, isAvailable, conn) {
  await run(conn).execute('UPDATE menu_items SET is_available = ? WHERE item_id = ?', [isAvailable, id]);
}

module.exports = { list, findById, findManyForUpdate, create, update, setAvailable };

