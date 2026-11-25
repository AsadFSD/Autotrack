const express = require('express');
const router = express.Router();
const maintenanceController = require('../controllers/maintenance.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

router.use(verifyJWT);

router.get('/assigned', requireRole('service_center', 'admin'), maintenanceController.getAssignedMaintenanceSchedules);
router.get('/upcoming', requireRole('owner', 'admin', 'service_center'), maintenanceController.getUpcomingMaintenance);
router.get('/overdue', maintenanceController.getOverdueMaintenance);
router.get('/templates', maintenanceController.getServiceTemplates);
router.all('/calculate-charges', maintenanceController.calculateCharges);

router.post('/schedule-with-counter-offer', requireRole('service_center'), maintenanceController.scheduleWithCounterOffer);
router.get('/suggestions/:vehicle_id', requireRole('owner', 'admin'), maintenanceController.getMaintenanceSuggestions);
router.post('/suggestions/:suggestion_id/accept', requireRole('owner', 'admin'), maintenanceController.acceptMaintenanceSuggestion);
router.post('/suggestions/:suggestion_id/reject', requireRole('owner', 'admin'), maintenanceController.rejectMaintenanceSuggestion);

router.put('/vehicle/:vehicle_id/mileage', requireRole('service_center', 'admin'), maintenanceController.updateVehicleMileage);

router.post('/', requireRole('owner', 'admin', 'service_center'), maintenanceController.createMaintenanceSchedule);
router.get('/', maintenanceController.getMaintenanceSchedules);
router.get('/:id', maintenanceController.getMaintenanceScheduleById);
router.post('/:id/respond', requireRole('service_center', 'admin', 'owner', 'user', 'customer'), maintenanceController.respondToSchedule);
router.post('/:id/approve', requireRole('service_center', 'admin', 'owner', 'user', 'customer'), maintenanceController.approveMaintenanceSchedule);
router.put('/:id', requireRole('service_center', 'admin', 'owner', 'user', 'customer'), maintenanceController.updateMaintenanceSchedule);
router.delete('/:id', requireRole('owner', 'admin', 'service_center', 'user'), maintenanceController.deleteMaintenanceSchedule);
router.post('/:id/complete', requireRole('service_center', 'admin', 'owner', 'user'), maintenanceController.completeService);

module.exports = router;
