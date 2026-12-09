require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const mysql = require('mysql2/promise');

// Connection pool shared by all models.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

// Runs fn(conn) inside one transaction: commits if it resolves, rolls back if it throws.
// Use this for anything that changes data AND writes an audit_log row.
async function withTransaction(userId, fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('SET @app_user_id = ?', [userId]);
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    try { await conn.query('SET @app_user_id = NULL'); } catch (_) {}
    conn.release();
  }
}

module.exports = pool;
module.exports.withTransaction = withTransaction;

