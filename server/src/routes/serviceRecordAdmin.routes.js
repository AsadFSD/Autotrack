const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const controller = require('../controllers/serviceRecordAdmin.controller');

// ============ SERVICE RECORDS - CRUD ============

// Canonical routes are mounted at /service-records
// Create service record (SC manager or admin)
router.post(
  '/',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.createServiceRecord
);

// Get service record (any authenticated user)
router.get(
  '/:id',
  requireAuth,
  controller.getServiceRecord
);

// List service records for vehicle (any authenticated user)
router.get(
  '/vehicles/:vehicle_id',
  requireAuth,
  controller.listServiceRecordsForVehicle
);

// List service records for branch (SC manager or admin)
router.get(
  '/branches/:branch_id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.listServiceRecordsForBranch
);

// List service records for service center (SC manager or admin)
router.get(
  '/service-centers/:service_center_id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.listServiceRecordsForServiceCenter
);

// Update service record (SC manager or admin)
router.put(
  '/:id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.updateServiceRecord
);

// Delete service record (SC manager or admin)
router.delete(
  '/:id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.deleteServiceRecord
);

// ============ SERVICE RECORD WITH MEMBERS ============

// Get service record with all member assignments (any authenticated user)
router.get(
  '/:id/full',
  requireAuth,
  controller.getServiceRecordWithMembers
);

// Get assignments for a service record (any authenticated user)
router.get(
  '/:id/assignments',
  requireAuth,
  controller.getServiceRecordAssignments
);

// ============ MEMBER ASSIGNMENTS ============

// Assign member to service record (SC manager or admin)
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

// Get assignments for a member (SC manager or admin)
router.get(
  '/members/:member_id/assignments',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.getMemberAssignments
);

module.exports = router;
