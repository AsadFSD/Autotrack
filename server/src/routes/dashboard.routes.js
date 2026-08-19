const express = require('express');
const router = express.Router();
const { verifyJWT } = require('../middleware/auth');
const dashboardController = require('../controllers/dashboard.controller');

// All dashboard routes require authentication
router.use(verifyJWT);

// Get current user's dashboard configuration
router.get('/config', dashboardController.getDashboardConfig);

// Update dashboard configuration
router.put('/config', dashboardController.updateDashboardConfig);

// Toggle widget visibility
router.post('/widgets/toggle', dashboardController.toggleWidgetVisibility);

// Reorder widgets
router.post('/widgets/reorder', dashboardController.reorderWidgets);

// Update widget custom settings
router.post('/widgets/settings', dashboardController.updateWidgetSettings);

// Reset dashboard to defaults
router.post('/reset', dashboardController.resetToDefaults);

// Get default widgets for current user's role
router.get('/defaults', dashboardController.getDefaultWidgets);

module.exports = router;
