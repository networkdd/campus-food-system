const router = require('express').Router();
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const c = require('../controllers/menuItemsController');

// GET /api/menu-items?locationId=1&search=burger&category=Entrees
router.get('/', auth, c.listMenuItems);
router.post('/', auth, requireRole('dining_staff', 'admin'), c.createMenuItem);
router.put('/:id', auth, requireRole('dining_staff', 'admin'), c.updateMenuItem);
router.patch('/:id/visibility', auth, requireRole('dining_staff', 'admin'), c.setVisibility);

module.exports = router;
