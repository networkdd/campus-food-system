// Orders: place (one transaction with inventory), my orders, staff queue (oldest first), advance status, cancel. See business rules in docs/project-plan.md.
const notDone = (req, res) => res.status(501).json({ error: 'Not implemented yet' });

module.exports = {
  placeOrder: notDone,
  myOrders: notDone,
  staffQueue: notDone,
  updateStatus: notDone,
  cancelOrder: notDone,
};
