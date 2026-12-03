// Users: register, login, list users, change role, deactivate. Hash passwords with bcrypt. Log role changes with auditLogger.
const notDone = (req, res) => res.status(501).json({ error: 'Not implemented yet' });

module.exports = {
  register: notDone,
  login: notDone,
  listUsers: notDone,
  changeRole: notDone,
  deactivateUser: notDone,
};
