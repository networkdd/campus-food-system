const router = require('express').Router();
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const c = require('../controllers/usersController');

router.post('/register', c.register);
router.post('/login', c.login);
router.get('/', auth, requireRole('admin'), c.listUsers);
router.patch('/:id/role', auth, requireRole('admin'), c.changeRole);
router.patch('/:id/deactivate', auth, requireRole('admin'), c.deactivateUser);

module.exports = router;
