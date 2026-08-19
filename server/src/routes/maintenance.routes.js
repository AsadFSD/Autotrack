const express = require('express');
const router = express.Router();
const maintenanceController = require('../controllers/maintenance.controller');
const { verifyJWT, requireRole } = require('../middleware/auth');

// All maintenance routes require authentication
router.use(verifyJWT);

// Maintenance schedules - specific routes MUST come before /:id
router.get('/assigned', requireRole('service_center', 'service', 'admin'), maintenanceController.getAssignedMaintenanceSchedules);
router.get('/upcoming', requireRole('owner', 'admin', 'service_center'), maintenanceController.getUpcomingMaintenance);
router.get('/overdue', maintenanceController.getOverdueMaintenance);
router.get('/templates', maintenanceController.getServiceTemplates);

// Counter-offer suggestions - must come before /:id
router.post('/schedule-with-counter-offer', requireRole('service_center'), maintenanceController.scheduleWithCounterOffer);
router.get('/suggestions/:vehicle_id', requireRole('owner', 'admin'), maintenanceController.getMaintenanceSuggestions);
router.post('/suggestions/:suggestion_id/accept', requireRole('owner', 'admin'), maintenanceController.acceptMaintenanceSuggestion);
router.post('/suggestions/:suggestion_id/reject', requireRole('owner', 'admin'), maintenanceController.rejectMaintenanceSuggestion);

// Vehicle mileage updates - specific pattern won't conflict with /:id
router.put('/vehicle/:vehicle_id/mileage', requireRole('service_center', 'admin'), maintenanceController.updateVehicleMileage);

// Generic CRUD routes - these come last
router.post('/', requireRole('owner', 'admin'), maintenanceController.createMaintenanceSchedule);
router.get('/', maintenanceController.getMaintenanceSchedules);
router.get('/:id', maintenanceController.getMaintenanceScheduleById);
router.post('/:id/respond', requireRole('service_center', 'service', 'admin'), maintenanceController.respondToSchedule);
router.post('/:id/approve', requireRole('service_center', 'service', 'admin', 'owner'), maintenanceController.approveMaintenanceSchedule);
router.put('/:id', requireRole('service_center', 'admin', 'owner'), maintenanceController.updateMaintenanceSchedule);
router.delete('/:id', requireRole('owner', 'admin'), maintenanceController.deleteMaintenanceSchedule);
router.post('/:id/complete', requireRole('service_center', 'service', 'admin'), maintenanceController.completeService);

module.exports = router;
