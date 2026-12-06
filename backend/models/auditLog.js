const pool = require('../config/db');

// Table: audit_log (SELECT only here; rows are written with utils/auditlogger.js inside the
// same transaction as the change they describe).
async function list({ q, actionType, from, to, limit = 200, offset = 0 }) {
  const where = [];
  const params = [];
  if (actionType) { where.push('a.action_type = ?'); params.push(actionType); }
  if (from) { where.push('a.changed_at >= ?'); params.push(from); }
  if (to) { where.push('a.changed_at < DATE_ADD(?, INTERVAL 1 DAY)'); params.push(to); }
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(`(u.name LIKE ? OR u.email LIKE ? OR a.table_name LIKE ? OR CAST(a.record_id AS CHAR) LIKE ?
                 OR a.old_value LIKE ? OR a.new_value LIKE ?)`);
    params.push(like, like, like, like, like, like);
  }
  // query(), not execute(): MySQL 8 prepared statements reject numeric LIMIT/OFFSET parameters.
  const [rows] = await pool.query(
    `SELECT a.log_id, a.changed_by, u.name AS changed_by_name, u.email AS changed_by_email,
            a.action_type, a.table_name, a.record_id, a.old_value, a.new_value, a.changed_at
     FROM audit_log a JOIN users u ON u.user_id = a.changed_by
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY a.changed_at DESC, a.log_id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  return rows;
}

module.exports = { list };

