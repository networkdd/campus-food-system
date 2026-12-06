// Inventory: list quantities, low-stock items, adjust quantity. Adjustments are logged with auditLogger.
// At zero the database trigger marks the item unavailable.
const { withTransaction } = require('../config/db');
const inventory = require('../models/inventory');
const menu = require('../models/menuItems');
const { logChange } = require('../utils/auditlogger');
const { assertLocationAccess, scopeLocations } = require('../utils/access');
const { HttpError, wrap, int } = require('../utils/http');

async function scopeFromQuery(req) {
  let requested;
  if (req.query.locationId !== undefined) {
    requested = int(req.query.locationId);
    if (!(requested > 0)) throw new HttpError(400, 'Invalid locationId.');
  }
  return scopeLocations(req.user, requested);
}

const listInventory = wrap(async (req, res) => {
  res.json(await inventory.listAll({ locationIds: await scopeFromQuery(req) }));
});

const lowStock = wrap(async (req, res) => {
  res.json(await inventory.listAll({ locationIds: await scopeFromQuery(req), lowOnly: true }));
});

// PATCH /:itemId  body: { quantity }  (sets the exact new quantity)
const adjustInventory = wrap(async (req, res) => {
  const itemId = int(req.params.itemId);
  const quantity = int(req.body.quantity);
  if (!(itemId > 0)) throw new HttpError(400, 'Invalid item id.');
  if (!(quantity >= 0 && quantity <= 100000)) throw new HttpError(400, 'Quantity must be a whole number, 0 or higher.');

  await withTransaction(async (conn) => {
    // Lock order is always menu_items then inventory (same as order placement) to avoid deadlocks.
    const item = await menu.findById(itemId, conn, { forUpdate: true });
    if (!item) throw new HttpError(404, 'Menu item not found.');
    await assertLocationAccess(req.user, item.location_id, conn);
    const row = await inventory.findByItemId(itemId, conn, { forUpdate: true });
    if (!row) throw new HttpError(404, 'No inventory record for this item.');
    if (row.quantity === quantity) return;
    await inventory.setQuantity(itemId, quantity, conn);
    await logChange(conn, {
      changedBy: req.user.userId, actionType: 'inventory_adjust',
      tableName: 'inventory', recordId: itemId, oldValue: row.quantity, newValue: quantity,
    });
  });
  res.json({ item_id: itemId, quantity });
});

module.exports = { listInventory, lowStock, adjustInventory };
