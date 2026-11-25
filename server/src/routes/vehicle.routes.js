const express = require('express');
const router = express.Router();
const vehicleController = require('../controllers/vehicle.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

router.use(verifyJWT);

router.post('/', requireRole('service_center'), vehicleController.create);

router.get('/', vehicleController.getAll);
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

router.get('/:id', vehicleController.getById);
router.put('/:id', requireRole('admin', 'service_center', 'owner'), vehicleController.update);
router.delete('/:id', requireRole('admin', 'owner'), vehicleController.remove);

router.get('/:id/ownership', vehicleController.getOwnershipHistory);
router.get('/:id/ownership-history', vehicleController.getOwnershipHistory);
router.post('/:id/transfer', requireRole('owner', 'admin', 'service_center', 'user', 'customer'), vehicleController.transferVehicle);
router.post('/:id/transfer/initiate', requireRole('owner', 'admin', 'service_center', 'user', 'customer'), vehicleController.initiateTransfer);
router.post('/:id/transfer/accept', vehicleController.acceptTransfer);
router.post('/:id/transfer/reject', vehicleController.rejectTransfer);
router.post('/:id/transfer/cancel', vehicleController.cancelTransfer);
router.get('/:id/transfer-history', vehicleController.getTransferHistory);

module.exports = router;
