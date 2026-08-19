const { pool }      = require('../config/db');
const { getUserById: _getById } = require('../models/user.model');

function safeInt(val, def) {
  const n = parseInt(val, 10);
  return Number.isFinite(n) && n > 0 ? n : def;
}

async function me(req, res, next) {
  try {
    const user = await _getById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) { next(err); }
}

async function updateProfile(req, res, next) {
  try {
    const { first_name, last_name, name, firstName, lastName } = req.body;
    
    // Support multiple formats for backward compatibility
    let fName, lName;
    if (first_name || last_name) {
      // New format: first_name and last_name
      fName = (first_name || '').trim();
      lName = (last_name || '').trim();
    } else if (firstName && lastName) {
      // Alternate camelCase format
      fName = firstName.trim();
      lName = lastName.trim();
    } else if (name && name.trim()) {
      // Legacy format: parse full name
      const parts = name.trim().split(' ', 2);
      fName = parts[0];
      lName = parts[1] || '';
    } else {
      return res.status(400).json({ message: 'Name is required' });
    }

    if (!fName) {
      return res.status(400).json({ message: 'First name cannot be empty' });
    }

    await pool.query(
      'UPDATE users SET first_name = $1, last_name = $2 WHERE id = $3',
      [fName, lName, req.user.id]
    );
    const user = await _getById(req.user.id);
    res.json({ user });
  } catch (err) { next(err); }
}

/* GET /api/users  (admin, paginated) */
async function listUsers(req, res, next) {
  try {
    const page  = safeInt(req.query.page,  1);
    const limit = safeInt(req.query.limit, 50);
    const offset = (page - 1) * limit;

    const { rows } = await pool.query(
      `SELECT id, email, first_name, last_name, (first_name || ' ' || last_name) AS name, role, is_active, created_at
         FROM users
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    const { rows: [{ total }] } = await pool.query('SELECT COUNT(*)::int AS total FROM users');
    res.json({ users: rows, total, page, limit });
  } catch (err) { next(err); }
}

/* GET /api/users/:id  (admin + service) */
async function getUserById(req, res, next) {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      'SELECT id, email, first_name, last_name, (first_name || \' \' || last_name) AS name, role, is_active, created_at FROM users WHERE id = $1',
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'User not found' });
    res.json({ user: rows[0] });
  } catch (err) { next(err); }
}

async function deleteUser(req, res, next) {
  try {
    const { id } = req.params;
    if (req.user.id === id) return res.status(400).json({ message: 'Cannot delete yourself' });
    const { rows } = await pool.query('SELECT id, role FROM users WHERE id = $1', [id]);
    if (!rows.length) return res.status(404).json({ message: 'User not found' });
    if (rows[0].role === 'ADMIN' || rows[0].role === 'admin') return res.status(403).json({ message: 'Cannot delete ADMIN user' });
    await pool.query('UPDATE users SET is_active = false WHERE id = $1', [id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
}

async function toggleStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { rows } = await pool.query('SELECT id, is_active FROM users WHERE id = $1', [id]);
    if (!rows.length) return res.status(404).json({ message: 'User not found' });
    const newStatus = !rows[0].is_active;
    await pool.query('UPDATE users SET is_active = $1, updated_at = now() WHERE id = $2', [newStatus, id]);
    const user = await _getById(id);
    res.json({ success: true, user, is_active: newStatus });
  } catch (err) { next(err); }
}

async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const { first_name, last_name, name, firstName, lastName, role, is_active } = req.body;
    const { rows } = await pool.query('SELECT id FROM users WHERE id = $1', [id]);
    if (!rows.length) return res.status(404).json({ message: 'User not found' });
    
    // Support multiple name formats
    let fName, lName;
    if (first_name !== undefined || last_name !== undefined) {
      fName = (first_name || '').trim();
      lName = (last_name || '').trim();
    } else if (firstName && lastName) {
      fName = firstName.trim();
      lName = lastName.trim();
    } else if (name && name.trim()) {
      const parts = name.trim().split(' ', 2);
      fName = parts[0];
      lName = parts[1] || '';
    }
    
    if (fName !== undefined) {
      await pool.query('UPDATE users SET first_name = $1, last_name = $2 WHERE id = $3', [fName, lName, id]);
    }

    if (role) {
      await pool.query('UPDATE users SET role = $1 WHERE id = $2', [role.toLowerCase(), id]);
    }

    if (typeof is_active === 'boolean') {
      await pool.query('UPDATE users SET is_active = $1 WHERE id = $2', [is_active, id]);
    }

    const user = await _getById(id);
    res.json({ user });
  } catch (err) { next(err); }
}

module.exports = { me, updateProfile, listUsers, getUserById, deleteUser, toggleStatus, updateUser };
