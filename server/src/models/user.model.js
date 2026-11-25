const { pool } = require('../config/db');
const bcrypt = require('bcrypt');

function sanitizeUsername(input) {
  if (!input) return '';
  return String(input).trim().replace(/^@/, '').toLowerCase();
}

function isValidUsernameFormat(username) {
  return /^[a-z0-9_.]{3,30}$/.test(username);
}

async function isUsernameAvailable(username, excludeUserId = null) {
  const clean = sanitizeUsername(username);
  if (!clean || !isValidUsernameFormat(clean)) return false;
  let query = 'SELECT id FROM users WHERE LOWER(username) = LOWER($1)';
  const params = [clean];
  if (excludeUserId) {
    query += ' AND id != $2';
    params.push(excludeUserId);
  }
  const { rows } = await pool.query(query, params);
  return rows.length === 0;
}

async function generateUniqueUsername(base, excludeUserId = null) {
  let cleanBase = sanitizeUsername(base).replace(/[^a-z0-9_.]/g, '_').replace(/^_+|_+$/g, '').substring(0, 24) || 'user';
  if (cleanBase.length < 3) cleanBase = `${cleanBase}_app`;

  let candidate = cleanBase;
  let counter = 1;
  while (!(await isUsernameAvailable(candidate, excludeUserId))) {
    candidate = `${cleanBase}${counter++}`;
  }
  return candidate;
}

async function createUser({ email, password, name, firstName, lastName, username, role = 'owner' }) {
  const hashed = await bcrypt.hash(password, 10);
  const first = firstName || (name ? name.split(' ')[0] : '');
  const last = lastName || (name ? name.split(' ').slice(1).join(' ') : '');
  
  let finalUsername = sanitizeUsername(username);
  if (finalUsername) {
    if (!isValidUsernameFormat(finalUsername)) {
      throw new Error('Username must be 3-30 characters long and can only contain letters, numbers, underscores, and dots.');
    }
    const available = await isUsernameAvailable(finalUsername);
    if (!available) {
      throw new Error(`Username @${finalUsername} is already taken. Please choose another.`);
    }
  } else {
    const seedName = first ? `${first}_${last}` : (email ? email.split('@')[0] : 'user');
    finalUsername = await generateUniqueUsername(seedName);
  }

  const fullName = `${first} ${last}`.trim();
  const res = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, name, username, role) 
     VALUES ($1, $2, $3, $4, $5, $6, $7) 
     RETURNING id, email, username, first_name, last_name, name, role, created_at`,
    [email, hashed, first, last, fullName, finalUsername, role]
  );
  return res.rows[0];
}

async function getUserByEmail(email) {
  const res = await pool.query(
    `SELECT id, email, username, first_name, last_name, (first_name || ' ' || last_name) AS name, password_hash, role, is_active, created_at 
     FROM users WHERE LOWER(email) = LOWER($1)`, 
    [email]
  );
  return res.rows[0] || null;
}

async function getUserById(id) {
  const res = await pool.query(
    `SELECT id, email, username, first_name, last_name, (first_name || ' ' || last_name) AS name, role, is_active, phone, email_prefs, created_at 
     FROM users WHERE id = $1`, 
    [id]
  );
  return res.rows[0] || null;
}

async function getUserByUsername(username) {
  const clean = sanitizeUsername(username);
  if (!clean) return null;
  const res = await pool.query(
    `SELECT id, email, username, first_name, last_name, (first_name || ' ' || last_name) AS name, role, is_active, phone, email_prefs, created_at 
     FROM users WHERE LOWER(username) = LOWER($1)`, 
    [clean]
  );
  return res.rows[0] || null;
}

async function listUsersPaginated(limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT id, email, username, first_name, last_name, (first_name || ' ' || last_name) AS name, role, is_active, created_at
     FROM users
     ORDER BY created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  const countRes = await pool.query('SELECT COUNT(*)::int AS total FROM users');
  return { users: rows, total: countRes.rows[0]?.total || 0 };
}

async function updateUserProfile(id, { firstName, lastName, phone, emailPrefs, username }) {
  const updates = [];
  const values = [];
  let idx = 1;

  if (firstName !== undefined) {
    updates.push(`first_name = $${idx++}`);
    values.push(firstName);
  }
  if (lastName !== undefined) {
    updates.push(`last_name = $${idx++}`);
    values.push(lastName);
  }
  if (firstName !== undefined || lastName !== undefined) {
    const curr = await getUserById(id);
    const updatedFirst = firstName !== undefined ? firstName : (curr?.first_name || '');
    const updatedLast = lastName !== undefined ? lastName : (curr?.last_name || '');
    updates.push(`name = $${idx++}`);
    values.push(`${updatedFirst} ${updatedLast}`.trim());
  }
  if (phone !== undefined) {
    updates.push(`phone = $${idx++}`);
    values.push(phone);
  }
  if (emailPrefs !== undefined && typeof emailPrefs === 'object') {
    updates.push(`email_prefs = $${idx++}`);
    values.push(JSON.stringify(emailPrefs));
  }
  if (username !== undefined && username !== null) {
    const clean = sanitizeUsername(username);
    if (clean) {
      if (!isValidUsernameFormat(clean)) {
        throw new Error('Username must be 3-30 characters long and contain only letters, numbers, underscores, or dots.');
      }
      const available = await isUsernameAvailable(clean, id);
      if (!available) {
        throw new Error(`Username @${clean} is already taken. Please select a different username.`);
      }
      updates.push(`username = $${idx++}`);
      values.push(clean);
    }
  }

  if (updates.length > 0) {
    updates.push(`updated_at = now()`);
    values.push(id);
    await pool.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx}`,
      values
    );
  }

  return getUserById(id);
}

async function updateUserRole(id, role) {
  const { rows } = await pool.query(
    `UPDATE users SET role = $1, updated_at = now() WHERE id = $2 RETURNING id, email, (first_name || ' ' || last_name) AS name, role, is_active`,
    [role.toLowerCase(), id]
  );
  return rows[0] || null;
}

async function toggleUserStatus(id) {
  const { rows } = await pool.query(
    `UPDATE users SET is_active = NOT is_active, updated_at = now() WHERE id = $1 RETURNING id, email, (first_name || ' ' || last_name) AS name, role, is_active`,
    [id]
  );
  return rows[0] || null;
}

async function setUserActiveStatus(id, isActive) {
  const { rows } = await pool.query(
    `UPDATE users SET is_active = $1, updated_at = now() WHERE id = $2 RETURNING id, email, (first_name || ' ' || last_name) AS name, role, is_active`,
    [isActive, id]
  );
  return rows[0] || null;
}

async function createPasswordResetToken(userId, token, expiresAt) {
  await pool.query(
    `INSERT INTO password_resets (user_id, token, expires_at) VALUES ($1, $2, $3)`,
    [userId, token, expiresAt]
  );
}

async function findValidPasswordReset(token) {
  const { rows } = await pool.query(
    `SELECT * FROM password_resets WHERE token = $1 AND expires_at > now()`,
    [token]
  );
  return rows[0] || null;
}

async function consumePasswordResetToken(tokenId, userId, newPassword) {
  const hashed = await bcrypt.hash(newPassword, 10);
  await pool.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [hashed, userId]);
  await pool.query('DELETE FROM password_resets WHERE id = $1', [tokenId]);
}

async function createRefreshToken({ user_id, token_hash, expires_at }) {
  const res = await pool.query(
    `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3) RETURNING id, user_id, token, expires_at, created_at`,
    [user_id, token_hash, expires_at]
  );
  return res.rows[0];
}

async function findRefreshTokenByHash(token_hash) {
  const res = await pool.query('SELECT * FROM refresh_tokens WHERE token = $1', [token_hash]);
  return res.rows[0] || null;
}

async function deleteRefreshTokenById(id) {
  await pool.query('DELETE FROM refresh_tokens WHERE id = $1', [id]);
}

module.exports = { 
  createUser, 
  getUserByEmail, 
  getUserById,
  getUserByUsername,
  isUsernameAvailable,
  sanitizeUsername,
  listUsersPaginated,
  updateUserProfile,
  updateUserRole,
  toggleUserStatus,
  setUserActiveStatus,
  createPasswordResetToken,
  findValidPasswordReset,
  consumePasswordResetToken,
  createRefreshToken,
  findRefreshTokenByHash,
  deleteRefreshTokenById,
  findByHash: findRefreshTokenByHash,
  deleteById: deleteRefreshTokenById
};
