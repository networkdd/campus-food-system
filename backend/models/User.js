const pool = require('../config/db');
const run = (conn) => conn || pool;

async function findByEmail(email, conn) {
  const [rows] = await run(conn).execute(
    'SELECT user_id, name, email, password_hash, role, is_active FROM users WHERE email = ?', [email]);
  return rows[0] || null;
}

async function findById(id, conn, { forUpdate = false } = {}) {
  const [rows] = await run(conn).execute(
    `SELECT user_id, name, email, role, is_active FROM users WHERE user_id = ?${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
  return rows[0] || null;
}

async function create({ name, email, passwordHash, role = 'student' }, conn) {
  const [res] = await run(conn).execute(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)', [name, email, passwordHash, role]);
  return res.insertId;
}

async function list(conn) {
  const [rows] = await run(conn).execute(
    'SELECT user_id, name, email, role, is_active, created_at FROM users ORDER BY name');
  return rows;
}

async function setRole(id, role, conn) {
  await run(conn).execute('UPDATE users SET role = ? WHERE user_id = ?', [role, id]);
}

async function deactivate(id, conn) {
  await run(conn).execute('UPDATE users SET is_active = FALSE WHERE user_id = ?', [id]);
}

// ---- staff_assignments ----
async function getAssignedLocationIds(userId, conn) {
  const [rows] = await run(conn).execute('SELECT location_id FROM staff_assignments WHERE user_id = ?', [userId]);
  return rows.map((r) => r.location_id);
}

async function isAssigned(userId, locationId, conn) {
  const [rows] = await run(conn).execute(
    'SELECT 1 FROM staff_assignments WHERE user_id = ? AND location_id = ?', [userId, locationId]);
  return rows.length > 0;
}

module.exports = { findByEmail, findById, create, list, setRole, deactivate, getAssignedLocationIds, isAssigned };

