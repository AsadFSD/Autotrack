const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/email.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

router.use(verifyJWT);

router.get('/logs',                    ctrl.getLogs);
router.get('/preferences',             ctrl.getPreferences);
router.get('/preferences/allowed',     ctrl.getAllowedPreferences);
router.get('/preferences/info/:notificationType', ctrl.getPreferenceInfo);
router.put('/preferences',             ctrl.updatePreferences);
router.post('/send-test',              requireRole('admin'), ctrl.sendTest);
router.post('/trigger-reminders',      requireRole('admin'), ctrl.triggerReminders);

module.exports = router;
