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

async function countUnread(userId) {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS cnt FROM notifications WHERE user_id = $1 AND read_at IS NULL',
    [userId]
  );
  return rows[0]?.cnt || 0;
}

module.exports = { listNotifications, markRead, countUnread };
