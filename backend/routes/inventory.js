const router = require('express').Router();
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const c = require('../controllers/inventoryController');

router.get('/', auth, requireRole('dining_staff', 'admin'), c.listInventory);
router.get('/low-stock', auth, requireRole('dining_staff', 'admin'), c.lowStock);
router.patch('/:itemId', auth, requireRole('dining_staff', 'admin'), c.adjustInventory);

module.exports = router;
