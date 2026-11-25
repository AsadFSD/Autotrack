const express = require('express');
const router = express.Router();
const emergencyController = require('../controllers/emergencyDispatch.controller');
const { authenticateToken } = require('../middleware/auth');

router.use(authenticateToken);

router.get('/catalog', emergencyController.getEmergencyCatalog);
router.get('/center/queue', emergencyController.getServiceCenterQueue);
router.post('/request', emergencyController.requestEmergencyDispatch);
router.get('/active', emergencyController.getActiveDispatch);
router.get('/history', emergencyController.getDispatchHistory);
router.get('/:id', emergencyController.getDispatchById);
router.post('/:id/update-status', emergencyController.updateDispatchStatus);
router.post('/:id/simulate-step', emergencyController.simulateDispatchStep);
router.post('/:id/cancel', emergencyController.cancelDispatch);

module.exports = router;
