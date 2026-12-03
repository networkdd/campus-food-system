const router = require('express').Router();
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const c = require('../controllers/auditLogController');

router.get('/', auth, requireRole('admin'), c.listAuditLog);

module.exports = router;
