// Writes one row to audit_log. Pass the same connection you use for the change
// so the log entry and the change succeed or fail together.
// action_type must be one of: 'price_change', 'order_cancel', 'inventory_adjust', 'role_change'
//
// Example:
//   await logChange(conn, {
//     changedBy: req.user.userId, actionType: 'price_change',
//     tableName: 'menu_items', recordId: itemId, oldValue: '8.50', newValue: '9.00',
//   });
async function logChange(conn, { changedBy, actionType, tableName, recordId, oldValue, newValue }) {
  await conn.execute(
    `INSERT INTO audit_log (changed_by, action_type, table_name, record_id, old_value, new_value)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [changedBy, actionType, tableName, recordId, String(oldValue ?? ''), String(newValue ?? '')]
  );
}

module.exports = { logChange };
