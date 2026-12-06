// Users: register, login, list users, change role, deactivate. Passwords are hashed with bcrypt.
// Role changes are logged with auditLogger.
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { withTransaction } = require('../config/db');
const users = require('../models/user');
const { logChange } = require('../utils/auditlogger');
const { HttpError, wrap, int } = require('../utils/http');

const ROLES = ['student', 'dining_staff', 'admin'];
const EMAIL_SUFFIX = (process.env.EMAIL_SUFFIX || '.edu').toLowerCase();
// Compared against when the email is unknown, so login takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const publicUser = (u) => ({ user_id: u.user_id, name: u.name, email: u.email, role: u.role });
const sign = (u) =>
  jwt.sign({ userId: u.user_id, role: u.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '8h' });

// Public sign-up. Always creates a student: roles are only assigned by an admin.
const register = wrap(async (req, res) => {
  const name = String(req.body.name ?? '').trim();
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');

  if (!name || name.length > 100) throw new HttpError(400, 'Name is required (100 characters max).');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 255 || !email.endsWith(EMAIL_SUFFIX)) {
    throw new HttpError(400, `Use your university email address (ending in ${EMAIL_SUFFIX}).`);
  }
  if (password.length < 8 || password.length > 72) throw new HttpError(400, 'Password must be 8 to 72 characters.');

  const passwordHash = await bcrypt.hash(password, 12);
  let id;
  try {
    id = await users.create({ name, email, passwordHash, role: 'student' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'An account with that email already exists.');
    throw err;
  }
  const user = { user_id: id, name, email, role: 'student' };
  res.status(201).json({ token: sign(user), user });
});

const login = wrap(async (req, res) => {
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');

  const u = await users.findByEmail(email);
  const ok = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !ok) throw new HttpError(401, 'Invalid email or password.');
  if (!u.is_active) throw new HttpError(403, 'This account has been deactivated. Contact an administrator.');

  res.json({ token: sign(u), user: publicUser(u) });
});

const listUsers = wrap(async (req, res) => {
  res.json(await users.list());
});

const changeRole = wrap(async (req, res) => {
  const id = int(req.params.id);
  const role = String(req.body.role ?? '');
  if (!(id > 0)) throw new HttpError(400, 'Invalid user id.');
  if (!ROLES.includes(role)) throw new HttpError(400, `Role must be one of: ${ROLES.join(', ')}.`);
  if (id === Number(req.user.userId)) throw new HttpError(400, 'You cannot change your own role.');

  await withTransaction(async (conn) => {
    const user = await users.findById(id, conn, { forUpdate: true });
    if (!user) throw new HttpError(404, 'User not found.');
    if (user.role === role) return; // nothing to change, nothing to log
    await users.setRole(id, role, conn);
    await logChange(conn, {
      changedBy: req.user.userId, actionType: 'role_change',
      tableName: 'users', recordId: id, oldValue: user.role, newValue: role,
    });
  });
  res.json({ user_id: id, role });
});

const deactivateUser = wrap(async (req, res) => {
  const id = int(req.params.id);
  if (!(id > 0)) throw new HttpError(400, 'Invalid user id.');
  if (id === Number(req.user.userId)) throw new HttpError(400, 'You cannot deactivate your own account.');
  const user = await users.findById(id);
  if (!user) throw new HttpError(404, 'User not found.');
  await users.deactivate(id);
  res.json({ user_id: id, is_active: false });
});

module.exports = { register, login, listUsers, changeRole, deactivateUser };
