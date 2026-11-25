const { validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const userModel = require('../models/user.model');
const scModel = require('../models/serviceCenter.model');
const { sendResetEmail, sendConfirmationEmail } = require('../utils/email');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const emailPreferences = require('../utils/emailPreferences');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function register(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password, name, role, username } = req.body;
    const existing = await userModel.getUserByEmail(email);
    if (existing) return res.status(409).json({ message: 'Email already registered' });
    
    const normalizedRole = (role || 'owner').toString().toLowerCase();
    const user = await userModel.createUser({ email, password, name, username, role: normalizedRole });

    setImmediate(async () => {
      try {
        await emailPreferences.initializeDefaultPreferences(user.id, normalizedRole);
      } catch (err) {
        console.error(`[auth] Error initializing email preferences for user ${user.id}:`, err.message);
      }

      try {
        await sendConfirmationEmail(user);
      } catch (err) {
        console.error(`[auth] Error dispatching account confirmation email to ${user.email}:`, err.message);
      }
    });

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
      } catch (err) { next(err); }
    }

    res.status(201).json({ user, center });
  } catch (err) {
    if (err.message && (err.message.includes('Username') || err.message.includes('taken'))) {
      return res.status(400).json({ message: err.message });
    }
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const { email, password } = req.body;
    
    const identifier = String(email || '').trim();
    let user = await userModel.getUserByEmail(identifier);
    if (!user) {
      const byUsername = await userModel.getUserByUsername(identifier);
      if (byUsername?.email) {
        user = await userModel.getUserByEmail(byUsername.email);
      }
    }

    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.is_active) return res.status(403).json({ message: 'Account is disabled' });

    if (req.body.asAdmin && user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access required. This account does not have admin role.' });
    }

    const payload = { 
      id: user.id, 
      email: user.email, 
      username: user.username,
      name: user.name || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
      role: user.role 
    };
    const jwtSecret = process.env.JWT_SECRET || 'autotrack_jwt_secret_key_super_secure_2026';
    const token = jwt.sign(payload, jwtSecret, { expiresIn: process.env.JWT_EXPIRES_IN || '24h' });

    const plainRefresh = uuidv4() + uuidv4();
    const hashed = hashToken(plainRefresh);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); 
    await userModel.createRefreshToken({ user_id: user.id, token_hash: hashed, expires_at: expiresAt });

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',  
      maxAge: 24 * 60 * 60 * 1000,  
      path: '/'
    });

    res.json({ user: payload, refreshToken: plainRefresh, token, accessToken: token });
  } catch (err) {
    next(err);
  }
}

async function refreshToken(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ message: 'refreshToken required' });
    const hashed = hashToken(refreshToken);
    const row = await userModel.findRefreshTokenByHash(hashed);
    if (!row) return res.status(401).json({ message: 'Invalid refresh token' });
    if (new Date(row.expires_at) < new Date()) return res.status(401).json({ message: 'Refresh token expired' });

    await userModel.deleteRefreshTokenById(row.id);
    const user = await userModel.getUserById(row.user_id);
    if (!user) return res.status(401).json({ message: 'User not found' });
    
    const payload = { 
      id: user.id, 
      email: user.email, 
      username: user.username,
      name: user.name || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
      role: user.role 
    };
    const jwtSecret = process.env.JWT_SECRET || 'autotrack_jwt_secret_key_super_secure_2026';
    const accessToken = jwt.sign(payload, jwtSecret, { expiresIn: process.env.JWT_EXPIRES_IN || '24h' });

    const newPlain = uuidv4() + uuidv4();
    const newHash = hashToken(newPlain);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
    await userModel.createRefreshToken({ user_id: user.id, token_hash: newHash, expires_at: expiresAt });

    res.cookie('token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',  
      maxAge: 24 * 60 * 60 * 1000,  
      path: '/'
    });

    res.json({ refreshToken: newPlain, token: accessToken, accessToken });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    
    if (refreshToken) {
      const hash = hashToken(refreshToken);
      const row = await userModel.findRefreshTokenByHash(hash);
      if (row) {
        await userModel.deleteRefreshTokenById(row.id);
      }
    }
    
    res.clearCookie('token', { path: '/' });
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await userModel.getUserByEmail(email);
    if (!user) return res.status(200).json({ message: 'If the email exists, a reset link has been sent' });
    const token = uuidv4();
    const expires = new Date(Date.now() + 1000 * 60 * 60); 
    await userModel.createPasswordResetToken(user.id, token, expires);
    await sendResetEmail(user.email, token, user.name || user.username);
    res.json({ message: 'If the email exists, a reset link has been sent' });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    const pr = await userModel.findValidPasswordReset(token);
    if (!pr) return res.status(400).json({ message: 'Invalid or expired token' });
    
    await userModel.consumePasswordResetToken(pr.id, pr.user_id, password);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refreshToken, logout, forgotPassword, resetPassword };
