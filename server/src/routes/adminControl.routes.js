const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const controller = require('../controllers/adminControl.controller');



const userController = require('../controllers/user.controller');

// ============ SERVICE CENTER CONTROL (ADMIN ONLY) ============

// List suspended service centers
router.get(
  '/service-centers/suspended',
  requireAuth,
  requireRole('admin'),
  controller.listSuspendedServiceCenters
);

// Suspend service center
router.patch(
  '/service-centers/:id/suspend',
  requireAuth,
  requireRole('admin'),
  controller.suspendServiceCenter
);

// Reactivate service center
router.patch(
  '/service-centers/:id/reactivate',
  requireAuth,
  requireRole('admin'),
  controller.reactivateServiceCenter
);

// ============ MEMBER MANAGEMENT (ADMIN ONLY) ============

// List flagged members
router.get(
  '/members/flagged',
  requireAuth,
  requireRole('admin'),
  controller.listFlaggedMembers
);

// Flag member
router.post(
  '/members/:id/flag',
  requireAuth,
  requireRole('admin'),
  controller.flagMember
);

// Unflag member
router.patch(
  '/members/:id/unflag',
  requireAuth,
  requireRole('admin'),
  controller.unflagMember
);

// Update member trust score
router.post(
  '/members/:id/trust-score',
  requireAuth,
  requireRole('admin'),
  controller.updateMemberTrustScore
);

// ============ AUDIT LOGGING (ADMIN ONLY) ============

router.get(
  '/audit-logs',
  requireAuth,
  requireRole('admin'),
  controller.getAuditLog
);

// ============ DISPUTES (ADMIN ONLY) ============

router.get(
  '/disputes',
  requireAuth,
  requireRole('admin'),
  controller.listDisputes
);

router.patch(
  '/disputes/:id',
  requireAuth,
  requireRole('admin'),
  controller.resolveDispute
);

// ============ USER MANAGEMENT (ADMIN ONLY) ============

router.patch(
  '/users/:id/toggle-status',
  requireAuth,
  requireRole('admin'),
  userController.toggleStatus
);

// ============ ANALYTICS (ADMIN ONLY) ============

// Get system analytics
router.get(
  '/analytics/system',
  requireAuth,
  requireRole('admin'),
  controller.getSystemAnalytics
);

// Get member analytics
router.get(
  '/analytics/members',
  requireAuth,
  requireRole('admin'),
  controller.getMemberAnalytics
);

module.exports = router;
