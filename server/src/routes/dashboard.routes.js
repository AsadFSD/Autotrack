const express = require('express');
const router = express.Router();
const { verifyJWT } = require('../middleware/auth');
const dashboardController = require('../controllers/dashboard.controller');

router.use(verifyJWT);

router.get('/config', dashboardController.getDashboardConfig);

router.put('/config', dashboardController.updateDashboardConfig);

router.post('/widgets/toggle', dashboardController.toggleWidgetVisibility);

router.post('/widgets/reorder', dashboardController.reorderWidgets);

router.post('/widgets/settings', dashboardController.updateWidgetSettings);

router.post('/reset', dashboardController.resetToDefaults);

router.get('/defaults', dashboardController.getDefaultWidgets);

module.exports = router;
