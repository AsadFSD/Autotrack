const { pool } = require('../config/db');

async function getLogs({ userId = null, limit = 20, offset = 0 } = {}) {
  const params = [];
  let query = `SELECT * FROM email_logs`;
  
  if (userId) {
    params.push(userId);
    query += ` WHERE user_id = $${params.length}`;
  }
  
  query += ` ORDER BY created_at DESC`;
  
  params.push(limit);
  query += ` LIMIT $${params.length}`;
  
  params.push(offset);
  query += ` OFFSET $${params.length}`;
  
  const { rows } = await pool.query(query, params);
  return rows;
}

async function insertLog({ userId, email, type, status = 'sent', sentAt = new Date() }) {
  const { rows } = await pool.query(
    `INSERT INTO email_logs (user_id, email, type, status, sent_at)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [userId, email, type, status, sentAt]
  );
  return rows[0];
}

module.exports = {
  getLogs,
  insertLog
};
