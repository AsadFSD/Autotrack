const { pool } = require('../config/db');

async function createRefreshToken({ user_id, token_hash, expires_at }) {
  const res = await pool.query(
    `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1,$2,$3) RETURNING id,user_id,token,expires_at,created_at`,
    [user_id, token_hash, expires_at]
  );
  return res.rows[0];
}

async function findByHash(token_hash) {
  const res = await pool.query('SELECT * FROM refresh_tokens WHERE token = $1', [token_hash]);
  return res.rows[0];
}

async function deleteById(id) {
  await pool.query('DELETE FROM refresh_tokens WHERE id = $1', [id]);
}

module.exports = { createRefreshToken, findByHash, deleteById };
