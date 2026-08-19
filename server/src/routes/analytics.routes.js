const express = require('express');
const router = express.Router();
const analytics = require('../controllers/analytics.controller');
const { verifyJWT } = require('../middleware/auth');

router.use(verifyJWT);
router.get('/maintenance-cost', analytics.getMaintenanceCostReport);
router.get('/vehicle-utilization', analytics.getVehicleUtilization);
router.get('/service-center-ranking', analytics.getServiceCenterRanking);

module.exports = router;
