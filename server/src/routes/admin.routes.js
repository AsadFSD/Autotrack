const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/admin.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

router.use(verifyJWT, requireRole('admin'));

router.get('/stats',                        ctrl.getDashboardStats);
router.get('/operations-overview',          ctrl.getOperationsOverview);
router.get('/users',                        ctrl.getAllUsers);
router.patch('/users/:id/toggle-status',    ctrl.toggleUserStatus);
router.patch('/users/:id/role',             ctrl.changeUserRole);
router.get('/audit-logs',                   ctrl.getAuditLogs);

module.exports = router;
