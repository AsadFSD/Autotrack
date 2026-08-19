const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const controller = require('../controllers/serviceCenterAdmin.controller');

// ============ SERVICE CENTERS - ADMIN ONLY ============

// Create service center (admin)
router.post(
  '/service-centers',
  requireAuth,
  requireRole('admin'),
  controller.createServiceCenter
);

// List all service centers (admin)
router.get(
  '/service-centers',
  requireAuth,
  requireRole('admin'),
  controller.listServiceCenters
);

// Get service center performance metrics (admin) - MUST be before /:id route
router.get(
  '/service-centers/performance',
  requireAuth,
  requireRole('admin'),
  controller.getServiceCenterPerformance
);

// Get specific service center (admin)
router.get(
  '/service-centers/:id',
  requireAuth,
  requireRole('admin'),
  controller.getServiceCenter
);

// Update service center (admin)
router.put(
  '/service-centers/:id',
  requireAuth,
  requireRole('admin'),
  controller.updateServiceCenter
);

// Suspend service center (admin)
router.post(
  '/service-centers/:id/suspend',
  requireAuth,
  requireRole('admin'),
  controller.suspendServiceCenter
);

// Delete service center (admin)
router.delete(
  '/service-centers/:id',
  requireAuth,
  requireRole('admin'),
  controller.deleteServiceCenter
);

// Create branch (admin)
router.post(
  '/service-centers/:id/branches',
  requireAuth,
  requireRole('admin'),
  controller.createBranch
);

// List branches for service center (admin)
router.get(
  '/service-centers/:id/branches',
  requireAuth,
  requireRole('admin'),
  controller.listBranchesForServiceCenter
);

// Get specific branch (admin)
router.get(
  '/branches/:id',
  requireAuth,
  requireRole('admin'),
  controller.getBranch
);

// Update branch (admin)
router.put(
  '/branches/:id',
  requireAuth,
  requireRole('admin'),
  controller.updateBranch
);

// Deactivate branch (admin)
router.post(
  '/branches/:id/deactivate',
  requireAuth,
  requireRole('admin'),
  controller.deactivateBranch
);

// Activate branch (admin)
router.post(
  '/branches/:id/activate',
  requireAuth,
  requireRole('admin'),
  controller.activateBranch
);

// ============ MEMBERS - ADMIN & SC MANAGER ============

// Add member to service center/branch (admin or SC manager)
router.post(
  '/service-centers/members',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.addMember
);

// List members (admin or SC manager)
router.get(
  '/service-centers/members',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.listMembers
);

// Get members for specific service center
router.get(
  '/service-centers/:service_center_id/members',
  requireAuth,
  requireRole('admin', 'service_center'),
  (req, res, next) => {
    req.query.service_center_id = req.params.service_center_id;
    return controller.listMembers(req, res, next);
  }
);

// Get specific member (admin or SC manager)
router.get(
  '/service-centers/members/:id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.getMember
);

// Update member (admin or SC manager)
router.put(
  '/service-centers/members/:id',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.updateMember
);

// Deactivate member (admin or SC manager)
router.post(
  '/service-centers/members/:id/deactivate',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.deactivateMember
);

// Activate member (admin or SC manager)
router.post(
  '/service-centers/members/:id/activate',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.activateMember
);

// Flag member for review (admin or SC manager)
router.post(
  '/service-centers/members/:id/flag',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.flagMember
);

// Update member trust score (admin)
router.post(
  '/service-centers/members/:id/trust-score',
  requireAuth,
  requireRole('admin'),
  controller.updateTrustScore
);

// Get member trust score
router.get(
  '/service-centers/members/:id/trust-score',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.getMemberTrustScore
);

// Get all trust scores for a service center
router.get(
  '/service-centers/:id/trust-scores',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.getServiceCenterTrustScores
);

// Get member productivity metrics (admin or SC manager)
router.get(
  '/service-centers/members/:id/productivity',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.getMemberProductivityMetrics
);

// Get all members metrics for service center (admin or SC manager)
router.get(
  '/service-centers/:service_center_id/member-metrics',
  requireAuth,
  requireRole('admin', 'service_center'),
  controller.getServiceCenterMemberMetrics
);

module.exports = router;
