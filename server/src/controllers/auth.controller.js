const { validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { createUser, getUserByEmail } = require('../models/user.model');
const scModel = require('../models/serviceCenter.model');
const { pool } = require('../config/db');
const { sendResetEmail } = require('../utils/email');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const { createRefreshToken, findByHash, deleteById } = require('../models/refreshToken.model');
const emailPreferences = require('../utils/emailPreferences');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function register(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password, name, role } = req.body;
    const existing = await getUserByEmail(email);
    if (existing) return res.status(409).json({ message: 'Email already registered' });
    // Normalize role to the DB canonical form (lowercase). The public endpoint accepts 'owner'|'service'.
    const normalizedRole = (role || 'owner').toString().toLowerCase();
      const user = await createUser({ email, password, name, role: normalizedRole });

      // Initialize default email preferences for the new user (async, non-blocking)
      setImmediate(() => {
        emailPreferences.initializeDefaultPreferences(user.id, normalizedRole)
          .catch(err => console.error(`[auth] Error initializing email preferences for new user ${user.id}:`, err.message));
      });

      // If the registering user is creating a service center account, create a pending center record
      let center = null;
      if (normalizedRole === 'service_center') {
        try {
          const centerName = req.body.center_name || `${name}'s Service Center`;
          const centerData = {
            name: centerName,
            city: req.body.city || null,
            address: req.body.address || null,
            phone: req.body.phone || null,
            latitude: req.body.latitude ?? null,
            longitude: req.body.longitude ?? null,
            services: Array.isArray(req.body.services) ? req.body.services : [],
            specialties: Array.isArray(req.body.specialties) ? req.body.specialties : [],
            owner_user_id: user.id,
            status: 'under_review'
          };
          center = await scModel.createCenter(centerData);
        } catch (err) {
          console.error('[auth] Failed to create pending service center for new user:', err.message);
          // Do not fail registration if creating the center record fails; continue returning user
        }
      }

      res.status(201).json({ user, center });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password } = req.body;
    const user = await getUserByEmail(email);
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.is_active) return res.status(403).json({ message: 'Account is disabled' });

    // Optional: allow client to request admin-only login to provide clearer errors.
    // If the client sends { asAdmin: true } but the user is not an admin, reject explicitly.
    if (req.body.asAdmin && user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required. This account does not have admin role.' });
    }

    const payload = { id: user.id, email: user.email, role: user.role };
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1h' });

    // Create refresh token and store hashed version
    const plainRefresh = uuidv4() + uuidv4();
    const hashed = hashToken(plainRefresh);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7 days
    await createRefreshToken({ user_id: user.id, token_hash: hashed, expires_at: expiresAt });

    // Set JWT as HttpOnly cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',  // Changed from 'strict' to 'lax' to allow cross-port requests on network IP
      maxAge: 24 * 60 * 60 * 1000,  // 24h
      path: '/'
    });

    // Return only user info, not token (it's in the cookie now)
    res.json({ user: payload, refreshToken: plainRefresh });
  } catch (err) {
    next(err);
  }
}

async function refreshToken(req, res) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ message: 'refreshToken required' });
    const hashed = hashToken(refreshToken);
    const row = await findByHash(hashed);
    if (!row) return res.status(401).json({ message: 'Invalid refresh token' });
    if (new Date(row.expires_at) < new Date()) return res.status(401).json({ message: 'Refresh token expired' });

    // Rotate: delete old token and issue a new one
    await deleteById(row.id);
    const userRow = await pool.query('SELECT id,email,role FROM users WHERE id = $1', [row.user_id]);
    const user = userRow.rows[0];
    const payload = { id: user.id, email: user.email, role: user.role };
    const accessToken = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1h' });

    const newPlain = uuidv4() + uuidv4();
    const newHash = hashToken(newPlain);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
    await createRefreshToken({ user_id: user.id, token_hash: newHash, expires_at: expiresAt });

    // Set new JWT as HttpOnly cookie
    res.cookie('token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000,  // 24h
      path: '/'
    });

    res.json({ refreshToken: newPlain });
  } catch (err) {
    console.error('refreshToken error', err);
    res.status(500).json({ message: 'Internal error' });
  }
}

async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    // Optionally delete the refresh token if provided
    if (refreshToken) {
      const hash = hashToken(refreshToken);
      const row = await findByHash(hash);
      if (row) {
        await deleteById(row.id);
      }
    }
    // Clear the token cookie
    res.clearCookie('token', { path: '/' });
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await getUserByEmail(email);
    if (!user) return res.status(200).json({ message: 'If the email exists, a reset link has been sent' });
    const token = uuidv4();
    const expires = new Date(Date.now() + 1000 * 60 * 60); // 1 hour
    await pool.query('INSERT INTO password_resets (user_id, token, expires_at) VALUES ($1,$2,$3)', [user.id, token, expires]);
    await sendResetEmail(user.email, token);
    res.json({ message: 'If the email exists, a reset link has been sent' });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    const row = await pool.query('SELECT * FROM password_resets WHERE token = $1 AND expires_at > now()', [token]);
    if (!row.rows.length) return res.status(400).json({ message: 'Invalid or expired token' });
    const pr = row.rows[0];
    const hashed = await bcrypt.hash(password, 10);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hashed, pr.user_id]);
    await pool.query('DELETE FROM password_resets WHERE id = $1', [pr.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refreshToken, logout, forgotPassword, resetPassword };
