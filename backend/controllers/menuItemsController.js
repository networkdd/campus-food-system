// Menu items: browse by location (search + category), add, edit, hide, update price.
// Price changes are logged with auditLogger.
const { withTransaction } = require('../config/db');
const menu = require('../models/menuItems');
const inventory = require('../models/inventory');
const locations = require('../models/location');
const { logChange } = require('../utils/auditlogger');
const { assertLocationAccess, scopeLocations } = require('../utils/access');
const { HttpError, wrap, int } = require('../utils/http');

const DUP = 'An item with that name already exists at this location.';

function parseItem(body) {
  const name = String(body.name ?? '').trim();
  const category = String(body.category ?? '').trim();
  const price = Math.round(Number(body.price) * 100) / 100;
  if (!name || name.length > 100) throw new HttpError(400, 'Name is required (100 characters max).');
  if (category.length > 50) throw new HttpError(400, 'Category is limited to 50 characters.');
  if (!Number.isFinite(price) || price < 0 || price > 9999.99) throw new HttpError(400, 'Price must be between 0 and 9999.99.');
  return { name, category: category || null, price };
}

// GET /api/menu-items?locationId=1&search=burger&category=Entrees
const listMenuItems = wrap(async (req, res) => {
  const { search, category } = req.query;
  let locationId;
  if (req.query.locationId !== undefined) {
    locationId = int(req.query.locationId);
    if (!(locationId > 0)) throw new HttpError(400, 'Invalid locationId.');
  }
  const filters = {
    search: typeof search === 'string' && search.trim() ? search.trim() : undefined,
    category: typeof category === 'string' && category.trim() ? category.trim() : undefined,
  };
  if (req.user.role === 'dining_staff') {
    filters.locationIds = await scopeLocations(req.user, locationId);
  } else {
    filters.locationId = locationId;
  }
  res.json(await menu.list(filters));
});

// `quantity` sets starting stock. An item starts available only if it has stock.
const createMenuItem = wrap(async (req, res) => {
  const locationId = int(req.body.location_id ?? req.body.locationId);
  if (!(locationId > 0)) throw new HttpError(400, 'location_id is required.');
  const data = parseItem(req.body);
  const quantity = req.body.quantity === undefined ? 0 : int(req.body.quantity);
  if (!(quantity >= 0 && quantity <= 100000)) throw new HttpError(400, 'Starting quantity must be a whole number, 0 or higher.');

  try {
    const itemId = await withTransaction(async (conn) => {
      await assertLocationAccess(req.user, locationId, conn);
      if (!(await locations.findById(locationId, conn))) throw new HttpError(404, 'Dining location not found.');
      const id = await menu.create({ locationId, ...data, isAvailable: quantity > 0 }, conn);
      await inventory.create(id, quantity, 5, conn); // every item gets its inventory row
      return id;
    });
    res.status(201).json({ item_id: itemId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, DUP);
    throw err;
  }
});

const updateMenuItem = wrap(async (req, res) => {
  const id = int(req.params.id);
  if (!(id > 0)) throw new HttpError(400, 'Invalid item id.');
  const data = parseItem(req.body);

  try {
    await withTransaction(async (conn) => {
      const item = await menu.findById(id, conn, { forUpdate: true });
      if (!item) throw new HttpError(404, 'Menu item not found.');
      await assertLocationAccess(req.user, item.location_id, conn);
      await menu.update(id, data, conn);
      if (Number(item.price) !== data.price) {
        await logChange(conn, {
          changedBy: req.user.userId, actionType: 'price_change',
          tableName: 'menu_items', recordId: id, oldValue: Number(item.price).toFixed(2), newValue: data.price.toFixed(2),
        });
      }
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, DUP);
    throw err;
  }
  res.json({ item_id: id });
});

// PATCH /:id/visibility  body: { is_available: true|false }
// The schema has no separate "hidden" column, so hiding = marking unavailable.
// Staff re-enable an item after restocking; an item with zero stock can't be enabled.
const setVisibility = wrap(async (req, res) => {
  const id = int(req.params.id);
  if (!(id > 0)) throw new HttpError(400, 'Invalid item id.');
  const value = req.body.is_available ?? req.body.isAvailable;
  if (typeof value !== 'boolean') throw new HttpError(400, 'is_available must be true or false.');

  await withTransaction(async (conn) => {
    const item = await menu.findById(id, conn, { forUpdate: true }); // lock order: menu_items, then inventory
    if (!item) throw new HttpError(404, 'Menu item not found.');
    await assertLocationAccess(req.user, item.location_id, conn);
    if (value) {
      const inv = await inventory.findByItemId(id, conn, { forUpdate: true });
      if (!inv || inv.quantity === 0) throw new HttpError(409, 'Add stock before making this item available.');
    }
    await menu.setAvailable(id, value, conn);
  });
  res.json({ item_id: id, is_available: value });
});

module.exports = { listMenuItems, createMenuItem, updateMenuItem, setVisibility };