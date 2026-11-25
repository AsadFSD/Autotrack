const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const controller = require('../controllers/admin.controller');

router.post(
  '/',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.createServiceRecord
);

router.get(
  '/:id',
  requireAuth,
  controller.getServiceRecord
);

router.get(
  '/vehicles/:vehicle_id',
  requireAuth,
  controller.listServiceRecordsForVehicle
);

router.get(
  '/branches/:branch_id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.listServiceRecordsForBranch
);

router.get(
  '/service-centers/:service_center_id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.listServiceRecordsForServiceCenter
);

router.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.updateServiceRecord
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.deleteServiceRecord
);

router.get(
  '/:id/full',
  requireAuth,
  controller.getServiceRecordWithMembers
);

router.get(
  '/:id/assignments',
  requireAuth,
  controller.getServiceRecordAssignments
);

router.post(
  '/assignments',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.assignMemberToServiceRecord
);

router.post(
  '/:id/assignments',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.assignMemberToServiceRecord
);

router.post(
  '/:id/assign-members',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.assignMemberToServiceRecord
);

router.get(
  '/members/:member_id/assignments',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.getMemberAssignments
);

module.exports = router;
