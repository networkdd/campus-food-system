// Audit log: admin-only, searchable/filterable list. Read-only (entries can never be edited or deleted).
const auditLog = require('../models/auditlog');
const { HttpError, wrap } = require('../utils/http');

const ACTIONS = ['price_change', 'order_cancel', 'inventory_adjust', 'role_change'];
const DATE = /^\d{4}-\d{2}-\d{2}$/; // YYYY-MM-DD

// GET /api/audit-log?q=&actionType=&from=YYYY-MM-DD&to=YYYY-MM-DD&limit=&offset=
const listAuditLog = wrap(async (req, res) => {
  const { q, actionType, from, to } = req.query;
  if (actionType && !ACTIONS.includes(actionType)) throw new HttpError(400, `actionType must be one of: ${ACTIONS.join(', ')}`);
  if ((from && !DATE.test(from)) || (to && !DATE.test(to))) throw new HttpError(400, 'from and to must be dates in YYYY-MM-DD format');

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 500);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
  res.json(await auditLog.list({
    q: typeof q === 'string' && q.trim() ? q.trim() : undefined, actionType, from, to, limit, offset,
  }));
});

module.exports = { listAuditLog };
