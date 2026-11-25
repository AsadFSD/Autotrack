const userModel = require('../models/user.model');

function safeInt(val, def) {
  const n = parseInt(val, 10);
  return Number.isFinite(n) && n > 0 ? n : def;
}

async function me(req, res, next) {
  try {
    const user = await userModel.getUserById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) { next(err); }
}

async function updateProfile(req, res, next) {
  try {
    const { first_name, last_name, name, firstName, lastName, phone, email_prefs, username } = req.body;
    
    let fName, lName;
    if (first_name !== undefined || last_name !== undefined) {
      fName = first_name !== undefined ? (first_name || '').trim() : undefined;
      lName = last_name !== undefined ? (last_name || '').trim() : undefined;
    } else if (firstName !== undefined || lastName !== undefined) {
      fName = firstName !== undefined ? (firstName || '').trim() : undefined;
      lName = lastName !== undefined ? (lastName || '').trim() : undefined;
    } else if (name && name.trim()) {
      const parts = name.trim().split(' ', 2);
      fName = parts[0];
      lName = parts[1] || '';
    }

    if (fName !== undefined && !fName) {
      return res.status(400).json({ message: 'First name cannot be empty' });
    }

    const user = await userModel.updateUserProfile(req.user.id, {
      firstName: fName,
      lastName: lName,
      phone: phone !== undefined ? (phone ? phone.trim() : null) : undefined,
      emailPrefs: email_prefs,
      username: username !== undefined ? username : undefined
    });

    res.json({ user });
  } catch (err) {
    if (err.message && (err.message.includes('Username') || err.message.includes('taken'))) {
      return res.status(400).json({ message: err.message });
    }
    next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const page  = safeInt(req.query.page,  1);
    const limit = safeInt(req.query.limit, 50);
    const offset = (page - 1) * limit;

    const { users, total } = await userModel.listUsersPaginated(limit, offset);
    res.json({ users, total, page, limit });
  } catch (err) { next(err); }
}

async function getUserById(req, res, next) {
  try {
    const { id } = req.params;
    if (!id) return res.status(400).json({ message: 'User identifier is required' });

    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    let user = null;

    if (isUUID) {
      user = await userModel.getUserById(id);
    }
    
    if (!user) {
      user = await userModel.getUserByUsername(id);
    }

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) { next(err); }
}

async function getUserByUsername(req, res, next) {
  try {
    const { username } = req.params;
    const user = await userModel.getUserByUsername(username);
    if (!user) return res.status(404).json({ message: `No user found with username '@${username.replace(/^@/, '')}'` });
    res.json({ user });
  } catch (err) { next(err); }
}

async function checkUsernameAvailability(req, res, next) {
  try {
    const { username } = req.params;
    const clean = String(username || '').trim().replace(/^@/, '').toLowerCase();
    const isValid = /^[a-z0-9_.]{3,30}$/.test(clean);
    
    if (!isValid) {
      return res.json({ 
        username: clean, 
        available: false, 
        valid: false, 
        message: 'Must be 3-30 characters (letters, numbers, underscores, and dots).' 
      });
    }

    const currentUserId = req.user ? req.user.id : null;
    const available = await userModel.isUsernameAvailable(clean, currentUserId);
    res.json({ 
      username: clean, 
      available, 
      valid: true, 
      message: available ? 'Username is available!' : 'Username is already taken.' 
    });
  } catch (err) { next(err); }
}

async function deleteUser(req, res, next) {
  try {
    const { id } = req.params;
    if (req.user.id === id) return res.status(400).json({ message: 'Cannot delete yourself' });
    const user = await userModel.getUserById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'ADMIN' || user.role === 'admin') return res.status(403).json({ message: 'Cannot delete ADMIN user' });
    
    await userModel.setUserActiveStatus(id, false);
    res.json({ ok: true });
  } catch (err) { next(err); }
}

async function toggleStatus(req, res, next) {
  try {
    const { id } = req.params;
    const user = await userModel.toggleUserStatus(id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ success: true, user, is_active: user.is_active });
  } catch (err) { next(err); }
}

async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const { first_name, last_name, name, firstName, lastName, role, is_active } = req.body;
    const existing = await userModel.getUserById(id);
    if (!existing) return res.status(404).json({ message: 'User not found' });
    
    let fName, lName;
    if (first_name !== undefined || last_name !== undefined) {
      fName = first_name !== undefined ? (first_name || '').trim() : undefined;
      lName = last_name !== undefined ? (last_name || '').trim() : undefined;
    } else if (firstName || lastName) {
      fName = firstName ? firstName.trim() : undefined;
      lName = lastName ? lastName.trim() : undefined;
    } else if (name && name.trim()) {
      const parts = name.trim().split(' ', 2);
      fName = parts[0];
      lName = parts[1] || '';
    }
    
    if (fName !== undefined || lName !== undefined) {
      await userModel.updateUserProfile(id, { firstName: fName, lastName: lName });
    }

    if (role) {
      await userModel.updateUserRole(id, role);
    }

    if (typeof is_active === 'boolean') {
      await userModel.setUserActiveStatus(id, is_active);
    }

    const updatedUser = await userModel.getUserById(id);
    res.json({ user: updatedUser });
  } catch (err) { next(err); }
}

module.exports = { 
  me, 
  updateProfile, 
  listUsers, 
  getUserById, 
  getUserByUsername,
  checkUsernameAvailability,
  deleteUser, 
  toggleStatus, 
  updateUser 
};
