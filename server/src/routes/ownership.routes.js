const express = require('express');
const router = express.Router();
const ownershipController = require('../controllers/ownership.controller');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Verification endpoints
router.post('/vehicles/:vehicleId/verification', authenticateToken, ownershipController.initiateVerification);
router.get('/verification/:verificationId', authenticateToken, ownershipController.getVerification);
router.get('/vehicles/:vehicleId/verification-history', authenticateToken, ownershipController.getVerificationHistory);
router.post('/verification/:verificationId/approve', authenticateToken, requireRole('service_center', 'admin'), ownershipController.approveVerification);
router.post('/verification/:verificationId/reject', authenticateToken, requireRole('service_center', 'admin'), ownershipController.rejectVerification);
router.get('/branch/:branchId/pending-verifications', authenticateToken, requireRole('service_center', 'admin'), ownershipController.getPendingVerificationsForBranch);

// Ownership transfer endpoints
// NOTE: The canonical vehicle transfer endpoint is POST /api/vehicles/:id/transfer
// The service-center scoped alias was removed to avoid duplicate/ambiguous routes.
router.get('/vehicles/:vehicleId/ownership-history', authenticateToken, ownershipController.getOwnershipHistory);
router.get('/vehicles/:vehicleId/transfer-logs', authenticateToken, ownershipController.getTransferLogs);
router.get('/users/:userId/transfer-history', authenticateToken, ownershipController.getUserTransferHistory);

// Admin endpoints
router.post('/admin/vehicles/:vehicleId/reverse-transfer', authenticateToken, requireRole('admin'), ownershipController.reverseTransfer);

module.exports = router;
