const express = require('express');
const router  = express.Router();
const ctrl    = require('../controllers/admin.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

router.use(verifyJWT, requireRole('admin'));

router.get('/stats',                        ctrl.getDashboardStats);
router.get('/operations-overview',          ctrl.getOperationsOverview);
router.get('/analytics/system',             ctrl.getSystemAnalytics);
router.get('/analytics/members',            ctrl.getMemberAnalytics);

router.get('/users',                        ctrl.getAllUsers);
router.patch('/users/:id/toggle-status',    ctrl.toggleUserStatus);
router.patch('/users/:id/role',             ctrl.changeUserRole);

router.get('/audit-logs',                   ctrl.getAuditLogs);
router.get('/audit-log',                    ctrl.getAuditLogs);

router.get('/service-centers/suspended',    ctrl.listSuspendedServiceCenters);
router.get('/service-centers/performance',  ctrl.getServiceCenterPerformance);
router.get('/service-centers',              ctrl.listServiceCenters);
router.post('/service-centers',             ctrl.createServiceCenter);
router.get('/service-centers/:id',          ctrl.getServiceCenter);
router.put('/service-centers/:id',          ctrl.updateServiceCenter);
router.delete('/service-centers/:id',       ctrl.deleteServiceCenter);
router.post('/service-centers/:id/suspend', ctrl.suspendServiceCenter);
router.patch('/service-centers/:id/suspend', ctrl.suspendServiceCenter);
router.post('/service-centers/:id/reactivate', ctrl.reactivateServiceCenter);
router.patch('/service-centers/:id/reactivate', ctrl.reactivateServiceCenter);
router.post('/service-centers/:id/activate', ctrl.activateServiceCenter);

router.post('/service-centers/:id/branches', ctrl.createBranch);
router.get('/service-centers/:id/branches', ctrl.listBranchesForServiceCenter);
router.get('/branches/:id',                 ctrl.getBranch);
router.put('/branches/:id',                 ctrl.updateBranch);
router.post('/branches/:id/deactivate',     ctrl.deactivateBranch);
router.post('/branches/:id/activate',       ctrl.activateBranch);

router.get('/members/flagged',              ctrl.listFlaggedMembers);
router.post('/members/:id/flag',            ctrl.flagMember);
router.patch('/members/:id/unflag',         ctrl.unflagMember);

router.post('/service-centers/members',     ctrl.addMember);
router.get('/service-centers/members',      ctrl.listMembers);
router.get('/service-centers/:service_center_id/members', (req, res, next) => {
  req.query.service_center_id = req.params.service_center_id;
  return ctrl.listMembers(req, res, next);
});
router.get('/service-centers/members/:id',  ctrl.getMember);
router.put('/service-centers/members/:id',  ctrl.updateMember);
router.post('/service-centers/members/:id/deactivate', ctrl.deactivateMember);
router.post('/service-centers/members/:id/activate', ctrl.activateMember);
router.post('/service-centers/members/:id/flag', ctrl.flagMember);
router.get('/service-centers/members/:id/productivity', ctrl.getMemberProductivityMetrics);
router.get('/service-centers/:service_center_id/member-metrics', ctrl.getServiceCenterMemberMetrics);

router.post('/service-records',             ctrl.createServiceRecord);
router.get('/service-records/:id',          ctrl.getServiceRecord);
router.put('/service-records/:id',          ctrl.updateServiceRecord);
router.delete('/service-records/:id',       ctrl.deleteServiceRecord);
router.get('/service-records/:id/full',     ctrl.getServiceRecordWithMembers);
router.get('/service-records/:id/assignments', ctrl.getServiceRecordAssignments);
router.post('/service-records/:id/assignments', ctrl.assignMemberToServiceRecord);
router.post('/service-records/:id/assign-members', ctrl.assignMemberToServiceRecord);
router.get('/service-records/vehicles/:vehicle_id', ctrl.listServiceRecordsForVehicle);
router.get('/service-records/branches/:branch_id', ctrl.listServiceRecordsForBranch);
router.get('/service-records/service-centers/:service_center_id', ctrl.listServiceRecordsForServiceCenter);

module.exports = router;
