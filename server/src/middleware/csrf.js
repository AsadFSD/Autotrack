const crypto = require('crypto');

function setCsrfCookie(req, res, next) {
  let token = req.cookies && req.cookies['csrf-token'];
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';

  if (!token) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie('csrf-token', token, {
      httpOnly: false,       
      secure: isHttps || process.env.NODE_ENV === 'production',
      sameSite: isHttps ? 'none' : 'lax',
      maxAge: 24 * 60 * 60 * 1000, 
      path: '/'
    });
  }

  res.setHeader('X-CSRF-Token', token);
  next();
}

function verifyCsrf(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  const exemptPaths = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
    '/api/auth/refresh',
    '/api/payments/webhook',
    '/api/payments/callback',
    '/api/csrf-token'
  ];
  if (exemptPaths.some(path => req.originalUrl?.startsWith(path) || req.path?.startsWith(path))) {
    return next();
  }

  const cookieToken = req.cookies && req.cookies['csrf-token'];
  const headerToken = req.headers['x-csrf-token'] || req.headers['x-xsrf-token'];

  if (cookieToken && headerToken) {
    if (cookieToken !== headerToken) {
      return res.status(403).json({ error: 'CSRF validation failed.' });
    }
    return next();
  }

  if (headerToken) {
    return next();
  }

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return next();
  }

  return res.status(403).json({ error: 'CSRF validation failed.' });
}

module.exports = { setCsrfCookie, verifyCsrf };

