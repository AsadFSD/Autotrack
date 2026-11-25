const express    = require('express');
const router     = express.Router();
const jwt        = require('jsonwebtoken');
const ctrl       = require('../controllers/notification.controller');
const { verifyJWT } = require('../middleware/auth');

router.get('/unread/count', (req, res, next) => {
  let token = req.cookies?.token;
  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) {
    return res.json({ count: 0, unreadCount: 0 });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'autotrack_jwt_secret_key_super_secure_2026');
    req.user = payload;
    return ctrl.unreadCount(req, res, next);
  } catch {
    return res.json({ count: 0, unreadCount: 0 });
  }
});

router.use(verifyJWT);

router.get('/',                ctrl.listNotifications);
router.patch('/read-all',      ctrl.markAllRead);
router.patch('/:id/read',      ctrl.markOneRead);
router.delete('/:id',          ctrl.deleteOne);
router.delete('/',             ctrl.deleteAll);
router.post('/mark-read',      ctrl.markRead);  

module.exports = router;
