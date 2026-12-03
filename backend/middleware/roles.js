// Usage: router.get('/', auth, requireRole('admin'), handler)
// Roles: 'student', 'dining_staff', 'admin'
module.exports = function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user || !allowed.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    next();
  };
};

// TODO: dining staff may only act on their ASSIGNED location.
// Check staff_assignments (user_id, location_id) in the controller or add a helper here.
