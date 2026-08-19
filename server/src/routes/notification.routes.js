const express    = require('express');
const router     = express.Router();
const ctrl       = require('../controllers/notification.controller');
const { verifyJWT } = require('../middleware/auth');

router.use(verifyJWT);

router.get('/',                ctrl.listNotifications);
router.get('/unread/count',    ctrl.unreadCount);
router.patch('/read-all',      ctrl.markAllRead);
router.patch('/:id/read',      ctrl.markOneRead);
router.delete('/:id',          ctrl.deleteOne);
router.delete('/',             ctrl.deleteAll);
router.post('/mark-read',      ctrl.markRead);  

module.exports = router;
