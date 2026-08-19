const express = require('express');
const router = express.Router();
const vehicleController = require('../controllers/vehicle.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

router.use(verifyJWT);

// Create vehicle (admin/service_center/owner)
router.post('/', requireRole('admin', 'service_center', 'owner', 'service'), vehicleController.create);

// Get all vehicles (role-based filtering handled in controller)
router.get('/', vehicleController.getAll);

// Global transfer endpoints (must be defined BEFORE /:id to prevent route hijacking)
router.post('/transfers', requireRole('owner', 'admin'), (req, res, next) => {
  if (req.body.vehicleId || req.body.vehicle_id) {
    req.params.id = req.body.vehicleId || req.body.vehicle_id;
  }
  return vehicleController.initiateTransfer(req, res, next);
});
router.get('/transfers/pending', vehicleController.getPendingTransfers);
router.post('/transfers/claim', vehicleController.claimPendingTransfers);
router.post('/transfers/:id/accept', vehicleController.acceptTransfer);
router.post('/transfers/:id/reject', vehicleController.rejectTransfer);
router.post('/transfers/:id/cancel', vehicleController.cancelTransfer);

// Get vehicle by ID (authorization checked in controller)
router.get('/:id', vehicleController.getById);

// Update vehicle (admin/service_center/owner)
router.put('/:id', requireRole('admin', 'service_center', 'owner', 'service'), vehicleController.update);

// Delete vehicle (admin/owner)
router.delete('/:id', requireRole('admin', 'owner'), vehicleController.remove);

// Ownership & Transfer endpoints for a specific vehicle ID
router.get('/:id/ownership', vehicleController.getOwnershipHistory);
router.get('/:id/ownership-history', vehicleController.getOwnershipHistory);
router.post('/:id/transfer', requireRole('owner', 'admin'), vehicleController.transferVehicle);
router.post('/:id/transfer/initiate', requireRole('owner', 'admin'), vehicleController.initiateTransfer);
router.post('/:id/transfer/accept', vehicleController.acceptTransfer);
router.post('/:id/transfer/reject', vehicleController.rejectTransfer);
router.post('/:id/transfer/cancel', vehicleController.cancelTransfer);
router.get('/:id/transfer-history', vehicleController.getTransferHistory);

module.exports = router;
