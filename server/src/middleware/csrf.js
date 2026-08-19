const crypto = require('crypto');

/**
 * Generates a CSRF token and sets it as a readable (non-HttpOnly) cookie
 * Called on every request to ensure token is present
 */
function setCsrfCookie(req, res, next) {
  if (!req.cookies['csrf-token']) {
    const token = crypto.randomBytes(32).toString('hex');
    res.cookie('csrf-token', token, {
      httpOnly: false,          // Must be readable by JavaScript
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 24 * 60 * 60 * 1000  // 24 hours
    });
  }
  next();
}

/**
 * Validates that the x-csrf-token header matches the cookie value (Double Submit Cookie pattern)
 * Only required for state-changing requests (POST, PUT, PATCH, DELETE)
 * Exempts public auth endpoints that should be accessible to unauthenticated users
 */
function verifyCsrf(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Exempt public auth endpoints (no CSRF required for new sessions)
  const exemptPaths = ['/api/auth/login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password'];
  if (exemptPaths.some(path => req.path.startsWith(path))) {
    return next();
  }

  const cookieToken = req.cookies['csrf-token'];
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'CSRF validation failed.' });
  }
  next();
}

module.exports = { setCsrfCookie, verifyCsrf };
