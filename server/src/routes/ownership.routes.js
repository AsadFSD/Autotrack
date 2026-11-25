const express = require('express');
const router = express.Router();
const ownershipController = require('../controllers/ownership.controller');
const { authenticateToken, requireRole } = require('../middleware/auth');

router.get('/vehicles/:vehicleId/ownership-history', authenticateToken, ownershipController.getOwnershipHistory);
router.get('/vehicles/:vehicleId/transfer-logs', authenticateToken, ownershipController.getTransferLogs);
router.get('/users/:userId/transfer-history', authenticateToken, ownershipController.getUserTransferHistory);

router.post('/admin/vehicles/:vehicleId/reverse-transfer', authenticateToken, requireRole('admin'), ownershipController.reverseTransfer);

module.exports = router;
