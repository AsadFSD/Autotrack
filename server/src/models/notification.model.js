const { pool } = require('../config/db');
const { hasColumn } = require('../utils/schemaCompat');

async function listNotifications(userId, limit = 100) {
  const hasPayload = await hasColumn('notifications', 'payload');
  const payloadCol = hasPayload ? ', payload' : '';
  
  const { rows } = await pool.query(
    `SELECT id,
            user_id,
            vehicle_id,
            type,
            title,
            message
            ${payloadCol},
            status,
            read_at,
            scheduled_at,
            created_at,
            updated_at
       FROM notifications
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [userId, limit]
  );
  return rows;
}

async function markRead(ids = []) {
  if (!ids.length) return [];
  const { rows } = await pool.query(
    'UPDATE notifications SET read_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ANY($1::uuid[]) RETURNING *',
    [ids]
  );
  return rows;
}

async function markAllRead(userId) {
  const { rowCount } = await pool.query(
    'UPDATE notifications SET read_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND read_at IS NULL',
    [userId]
  );
  return rowCount;
}

async function deleteNotification(id, userId) {
  const { rowCount } = await pool.query(
    'DELETE FROM notifications WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return rowCount > 0;
}

async function deleteAllNotifications(userId) {
  const { rowCount } = await pool.query(
    'DELETE FROM notifications WHERE user_id = $1',
    [userId]
  );
  return rowCount;
}

async function countUnread(userId) {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND read_at IS NULL',
    [userId]
  );
  return rows[0]?.cnt || 0;
}

async function insertNotification({ userId, type, title, message, payload }) {
  const payloadStr = typeof payload === 'object' ? JSON.stringify(payload) : String(payload || '{}');
  const { rows } = await pool.query(
    `INSERT INTO notifications (user_id, type, title, message, payload)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [userId, type, title, message, payloadStr]
  );
  return rows[0];
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
  deleteNotification,
  deleteAllNotifications,
  countUnread,
  insertNotification
};
