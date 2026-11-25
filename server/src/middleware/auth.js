const jwt = require('jsonwebtoken');

const verifyJWT = (req, res, next) => {
  let token = req.cookies?.token;
  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) return res.status(401).json({ message: 'No token' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'autotrack_jwt_secret_key_super_secure_2026');
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

const requireAuth = verifyJWT;

const authenticateToken = verifyJWT;

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
  const normalizedAllowed = roles.map((r) => String(r).toLowerCase());
  const userRole = String(req.user.role || '').toLowerCase();

  const isMatch = normalizedAllowed.includes(userRole) ||
    (userRole === 'admin' || userRole === 'super_admin' ? normalizedAllowed.includes('admin') : false);

  if (!isMatch) return res.status(403).json({ message: 'Forbidden' });
  next();
};

module.exports = { verifyJWT, requireAuth, authenticateToken, requireRole };
