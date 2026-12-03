const router = require('express').Router();
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const c = require('../controllers/ordersController');

router.post('/', auth, requireRole('student'), c.placeOrder);
router.get('/my', auth, requireRole('student'), c.myOrders);
router.get('/queue', auth, requireRole('dining_staff', 'admin'), c.staffQueue);
router.patch('/:id/status', auth, requireRole('dining_staff', 'admin'), c.updateStatus);
router.patch('/:id/cancel', auth, requireRole('student'), c.cancelOrder);

module.exports = router;
