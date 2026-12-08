// Dining locations: list (with open/closed based on hours), create, update.
const locations = require('../models/location');
const users = require('../models/user');
const { HttpError, wrap, int } = require('../utils/http');
const { nowTime, isOpenAt, normalizeTime } = require('../utils/time');

function parseBody(body) {
  const name = String(body.name ?? '').trim();
  const building = String(body.building ?? '').trim();
  const openingTime = normalizeTime(body.opening_time ?? body.openingTime);
  const closingTime = normalizeTime(body.closing_time ?? body.closingTime);
  if (!name || name.length > 100) throw new HttpError(400, 'Name is required (100 characters max).');
  if (!building || building.length > 100) throw new HttpError(400, 'Building is required (100 characters max).');
  if (!openingTime || !closingTime) throw new HttpError(400, 'Opening and closing times must look like 08:00.');
  if (openingTime === closingTime) throw new HttpError(400, 'Opening and closing times must be different.');
  return { name, building, openingTime, closingTime };
}

const listLocations = wrap(async (req, res) => {
  const now = nowTime();
  let rows = await locations.list();
  if (req.user.role === 'dining_staff') {
    const assignedIds = new Set((await users.getAssignedLocationIds(req.user.userId)).map(Number));
    rows = rows.filter((location) => assignedIds.has(Number(location.location_id)));
  }
  res.json(rows.map((l) => ({ ...l, is_open: isOpenAt(l.opening_time, l.closing_time, now) })));
});

const createLocation = wrap(async (req, res) => {
  const data = parseBody(req.body);
  const id = await locations.create(data);
  res.status(201).json({ location_id: id });
});

const updateLocation = wrap(async (req, res) => {
  const id = int(req.params.id);
  if (!(id > 0)) throw new HttpError(400, 'Invalid location id.');
  const data = parseBody(req.body);
  if (!(await locations.findById(id))) throw new HttpError(404, 'Dining location not found.');
  await locations.update(id, data);
  res.json({ location_id: id });
});

module.exports = { listLocations, createLocation, updateLocation };