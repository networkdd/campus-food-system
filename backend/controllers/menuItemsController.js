// Menu items: browse by location (search + category), add, edit, hide, update price. Log price changes with auditLogger.
const notDone = (req, res) => res.status(501).json({ error: 'Not implemented yet' });

module.exports = {
  listMenuItems: notDone,
  createMenuItem: notDone,
  updateMenuItem: notDone,
  setVisibility: notDone,
};
