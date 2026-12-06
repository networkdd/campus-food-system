const pool = require('../config/db');
const run = (conn) => conn || pool;

async function list(conn) {
  const [rows] = await run(conn).execute(
    'SELECT location_id, name, building, opening_time, closing_time FROM dining_locations ORDER BY name');
  return rows;
}

async function findById(id, conn) {
  const [rows] = await run(conn).execute(
    'SELECT location_id, name, building, opening_time, closing_time FROM dining_locations WHERE location_id = ?', [id]);
  return rows[0] || null;
}

async function create({ name, building, openingTime, closingTime }, conn) {
  const [res] = await run(conn).execute(
    'INSERT INTO dining_locations (name, building, opening_time, closing_time) VALUES (?, ?, ?, ?)',
    [name, building, openingTime, closingTime]);
  return res.insertId;
}

async function update(id, { name, building, openingTime, closingTime }, conn) {
  await run(conn).execute(
    'UPDATE dining_locations SET name = ?, building = ?, opening_time = ?, closing_time = ? WHERE location_id = ?',
    [name, building, openingTime, closingTime, id]);
}

module.exports = { list, findById, create, update };

