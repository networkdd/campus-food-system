const router = require('express').Router();
const auth = require('../middleware/auth');
const requireRole = require('../middleware/roles');
const c = require('../controllers/locationsController');

router.get('/', auth, c.listLocations);
router.post('/', auth, requireRole('admin'), c.createLocation);
router.put('/:id', auth, requireRole('admin'), c.updateLocation);

module.exports = router;
