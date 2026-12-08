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
