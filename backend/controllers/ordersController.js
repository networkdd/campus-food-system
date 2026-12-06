// Orders: place (one transaction with inventory), my orders, staff queue (oldest first), advance status, cancel.
// Business rules: docs/project-plan.md
const { withTransaction } = require('../config/db');
const orders = require('../models/order');
const inventory = require('../models/inventory');
const locations = require('../models/location');
const menu = require('../models/menuItems');
const users = require('../models/user');
const { logChange } = require('../utils/auditlogger');
const { assertLocationAccess } = require('../utils/access');
const { isOpenAt } = require('../utils/time');
const { HttpError, wrap, int } = require('../utils/http');

const MAX_LINES = 50;
const MAX_QTY = 20;
const NEXT = { Placed: 'Preparing', Preparing: 'Ready', Ready: 'Completed' };

// body: { location_id, items: [{ item_id, quantity, customization_note }] }
const placeOrder = wrap(async (req, res) => {
  const body = req.body || {};
  const locationId = int(body.location_id ?? body.locationId);
  if (!(locationId > 0)) throw new HttpError(400, 'location_id is required.');
  if (!Array.isArray(body.items) || body.items.length === 0) throw new HttpError(400, 'An order must contain at least one item.');
  if (body.items.length > MAX_LINES) throw new HttpError(400, `An order can have at most ${MAX_LINES} lines.`);

  // Merge repeated items (order_items is keyed on order + item).
  const lines = new Map(); // item_id -> { quantity, notes[] }
  for (const raw of body.items) {
    const itemId = int(raw.item_id ?? raw.itemId);
    const qty = int(raw.quantity);
    const note = String(raw.customization_note ?? raw.customizationNote ?? '').trim();
    if (!(itemId > 0)) throw new HttpError(400, 'Each item needs a valid item_id.');
    if (!(qty >= 1)) throw new HttpError(400, 'Each quantity must be a whole number, 1 or higher.');
    if (note.length > 255) throw new HttpError(400, 'Customization notes are limited to 255 characters.');
    const line = lines.get(itemId) || { quantity: 0, notes: [] };
    line.quantity += qty;
    if (line.quantity > MAX_QTY) throw new HttpError(400, `You can order at most ${MAX_QTY} of one item.`);
    if (note && !line.notes.includes(note)) line.notes.push(note);
    lines.set(itemId, line);
  }
  const itemIds = [...lines.keys()].sort((a, b) => a - b);

  const result = await withTransaction(async (conn) => {
    const loc = await locations.findById(locationId, conn);
    if (!loc) throw new HttpError(404, 'Dining location not found.');
    if (!isOpenAt(loc.opening_time, loc.closing_time)) throw new HttpError(409, `${loc.name} is closed right now.`);

    // Lock the menu rows (ascending id), then validate against what is really in the database.
    const found = await menu.findManyForUpdate(itemIds, conn);
    const byId = new Map(found.map((i) => [i.item_id, i]));
    for (const id of itemIds) {
      const it = byId.get(id);
      if (!it) throw new HttpError(400, `Item ${id} does not exist.`);
      if (it.location_id !== locationId) throw new HttpError(400, `${it.name} is not served at this location.`);
      if (!it.is_available) throw new HttpError(409, `${it.name} is not available.`);
    }

    const orderId = await orders.create({ userId: req.user.userId, locationId }, conn);
    let cents = 0;
    for (const id of itemIds) {
      const it = byId.get(id);
      const line = lines.get(id);
      // Atomic stock check + decrement: fails (and rolls everything back) if stock ran out.
      if (!(await inventory.decrement(id, line.quantity, conn))) throw new HttpError(409, `Not enough ${it.name} in stock.`);
      await orders.addItem({
        orderId, itemId: id, quantity: line.quantity,
        price: it.price, // price comes from the database, never from the request
        note: line.notes.join('; ').slice(0, 255) || null,
      }, conn);
      cents += Math.round(Number(it.price) * 100) * line.quantity;
    }
    return { orderId, total: cents / 100 };
  });

  res.status(201).json({ id: result.orderId, order_id: result.orderId, status: 'Placed', total: result.total });
});

const myOrders = wrap(async (req, res) => {
  res.json(await orders.listByUser(req.user.userId));
});

// Staff see their assigned locations only; admins see everything.
const staffQueue = wrap(async (req, res) => {
  const ids = req.user.role === 'admin' ? null : await users.getAssignedLocationIds(req.user.userId);
  res.json(await orders.listQueue(ids));
});

// Restores stock, marks the order Canceled and logs it. Call inside a transaction.
async function cancelInTransaction(conn, order, actorId) {
  const items = (await orders.getItems(order.order_id, conn)).sort((a, b) => a.item_id - b.item_id);
  for (const it of items) await inventory.increment(it.item_id, it.quantity, conn);
  await orders.setStatus(order.order_id, 'Canceled', conn);
  await logChange(conn, {
    changedBy: actorId, actionType: 'order_cancel',
    tableName: 'orders', recordId: order.order_id, oldValue: order.status, newValue: 'Canceled',
  });
}

// PATCH /:id/status  body: { status }
// Placed -> Preparing -> Ready -> Completed. Staff may also set Canceled from Placed/Preparing.
const updateStatus = wrap(async (req, res) => {
  const id = int(req.params.id);
  const status = String(req.body.status ?? '');
  if (!(id > 0)) throw new HttpError(400, 'Invalid order id.');
  if (![...Object.values(NEXT), 'Canceled'].includes(status)) {
    throw new HttpError(400, 'Status must be Preparing, Ready, Completed or Canceled.');
  }

  await withTransaction(async (conn) => {
    const order = await orders.findById(id, conn, { forUpdate: true });
    if (!order) throw new HttpError(404, 'Order not found.');
    await assertLocationAccess(req.user, order.location_id, conn);
    if (order.status === 'Completed' || order.status === 'Canceled') {
      throw new HttpError(409, 'Completed and canceled orders cannot be modified.');
    }
    if (status === 'Canceled') {
      if (order.status === 'Ready') throw new HttpError(409, 'A Ready order can no longer be canceled.');
      await cancelInTransaction(conn, order, req.user.userId);
    } else {
      if (NEXT[order.status] !== status) throw new HttpError(409, `A ${order.status} order can only move to ${NEXT[order.status]}.`);
      await orders.setStatus(id, status, conn);
    }
  });
  res.json({ id, status });
});

// Students can cancel their own order only while it is still Placed.
const cancelOrder = wrap(async (req, res) => {
  const id = int(req.params.id);
  if (!(id > 0)) throw new HttpError(400, 'Invalid order id.');

  await withTransaction(async (conn) => {
    const order = await orders.findById(id, conn, { forUpdate: true });
    if (!order || Number(order.user_id) !== Number(req.user.userId)) throw new HttpError(404, 'Order not found.');
    if (order.status !== 'Placed') throw new HttpError(409, 'Only orders that are still Placed can be canceled.');
    await cancelInTransaction(conn, order, req.user.userId);
  });
  res.json({ id, status: 'Canceled' });
});

module.exports = { placeOrder, myOrders, staffQueue, updateStatus, cancelOrder };
