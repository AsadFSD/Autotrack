const { pool } = require('../config/db');
const bcrypt = require('bcrypt');

async function createUser({ email, password, name, firstName, lastName, role = 'owner' }) {
  const hashed = await bcrypt.hash(password, 10);
  // Support both 'name' parameter and separate first/last names
  const first = firstName || (name ? name.split(' ')[0] : '');
  const last = lastName || (name ? name.split(' ').slice(1).join(' ') : '');
  
  const res = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, role) 
     VALUES ($1, $2, $3, $4, $5) 
     RETURNING id, email, first_name, last_name, role, created_at`,
    [email, hashed, first, last, role]
  );
  const user = res.rows[0];
  return user;
}

async function getUserByEmail(email) {
  const res = await pool.query('SELECT id, email, first_name, last_name, password_hash, role, is_active, created_at FROM users WHERE email = $1', [email]);
  return res.rows[0] || null;
}

async function getUserById(id) {
  const res = await pool.query(
    `SELECT id, email, first_name, last_name, role, is_active, created_at 
     FROM users WHERE id = $1`, 
    [id]
  );
  return res.rows[0] || null;
}

module.exports = { createUser, getUserByEmail, getUserById };
