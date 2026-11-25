const analyticsModel = require('../models/analytics.model');

async function getMaintenanceCostReport(req, res, next) {
  try {
    const { startDate, endDate, vehicleId } = req.query;
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'admin';
    const report = await analyticsModel.getMaintenanceCostReportData({
      startDate,
      endDate,
      vehicleId,
      userId: req.user.id,
      isAdmin
    });
    res.json({ report });
  } catch (err) { next(err); }
}

async function getVehicleUtilization(req, res, next) {
  try {
    const { limit = 20 } = req.query;
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'admin';
    const utilization = await analyticsModel.getVehicleUtilizationData({
      limit: parseInt(limit, 10) || 20,
      userId: req.user.id,
      isAdmin
    });
    res.json({ utilization });
  } catch (err) { next(err); }
}

async function getServiceCenterRanking(req, res, next) {
  try {
    const { period = 'year' } = req.query;
    const ranking = await analyticsModel.getServiceCenterRankingData(period);
    res.json({ ranking });
  } catch (err) { next(err); }
}

module.exports = { getMaintenanceCostReport, getVehicleUtilization, getServiceCenterRanking };
