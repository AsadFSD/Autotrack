const { pool } = require('../config/db');

async function createUpload({ ownerId, filename, url, mime, size }) {
  const { rows } = await pool.query(
    'INSERT INTO uploads (owner_id, filename, url, mime, size) VALUES ($1, $2, $3, $4, $5) RETURNING id, filename, url, mime, size, created_at',
    [ownerId, filename, url, mime, size]
  );
  return rows[0];
}

async function getUploadById(id) {
  const { rows } = await pool.query('SELECT * FROM uploads WHERE id = $1', [id]);
  return rows[0] || null;
}

module.exports = {
  createUpload,
  getUploadById
};
