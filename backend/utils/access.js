// Dining staff may only act on their ASSIGNED locations (staff_assignments). Admins may act anywhere.
const users = require('../models/user');
const { HttpError } = require('./http');

async function assertLocationAccess(user, locationId, conn) {
  if (user.role === 'admin') return;
  if (user.role === 'dining_staff' && (await users.isAssigned(user.userId, locationId, conn))) return;
  throw new HttpError(403, 'You are not assigned to this dining location.');
}

// Which locations may this user see in staff screens?
// Returns null for "all" (admin), or an array of location ids (possibly empty).
async function scopeLocations(user, requestedId) {
  if (user.role === 'admin') return requestedId ? [requestedId] : null;
  const mine = await users.getAssignedLocationIds(user.userId);
  if (requestedId) {
    if (!mine.includes(requestedId)) throw new HttpError(403, 'You are not assigned to this dining location.');
    return [requestedId];
  }
  return mine;
}

module.exports = { assertLocationAccess, scopeLocations };
