// Dining locations: list (with open/closed based on hours), create, update.
const notDone = (req, res) => res.status(501).json({ error: 'Not implemented yet' });

module.exports = {
  listLocations: notDone,
  createLocation: notDone,
  updateLocation: notDone,
};
