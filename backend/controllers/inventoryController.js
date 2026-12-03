// Inventory: list quantities, low-stock items, adjust quantity. Log adjustments with auditLogger. At zero the item becomes unavailable.
const notDone = (req, res) => res.status(501).json({ error: 'Not implemented yet' });

module.exports = {
  listInventory: notDone,
  lowStock: notDone,
  adjustInventory: notDone,
};
