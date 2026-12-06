const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Checks that the request has a valid login token AND that the account is still active.
// On success, req.user = { userId, role }. The role is read from the database on every
// request, so a role change or a deactivation takes effect immediately, not when the token expires.
module.exports = async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not logged in' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  try {
    const [rows] = await pool.execute('SELECT role, is_active FROM users WHERE user_id = ?', [payload.userId]);
    const u = rows[0];
    if (!u || !u.is_active) return res.status(401).json({ error: 'This account no longer has access' });
    req.user = { userId: payload.userId, role: u.role };
    next();
  } catch (err) {
    next(err);
  }
};

