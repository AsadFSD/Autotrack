const jwt = require('jsonwebtoken');

const verifyJWT = (req, res, next) => {
  // Read JWT from HttpOnly cookie
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ message: 'No token' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

const requireAuth = verifyJWT;

const authenticateToken = verifyJWT;

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
  const normalizedAllowed = roles.map((r) => String(r).toLowerCase());
  const userRole = String(req.user.role || '').toLowerCase();
  if (!normalizedAllowed.includes(userRole)) return res.status(403).json({ message: 'Forbidden' });
  next();
};

module.exports = { verifyJWT, requireAuth, authenticateToken, requireRole };
