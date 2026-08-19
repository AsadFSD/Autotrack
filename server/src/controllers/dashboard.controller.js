/**
 * Dashboard Controller
 * Handles dashboard configuration and customization endpoints
 */

const dashboardPreferences = require('../utils/dashboardPreferences');

/**
 * Get current user's dashboard configuration
 */
async function getDashboardConfig(req, res, next) {
  try {
    const userId = req.user.id;
    const userRole = req.user.role || 'owner';
    
    const config = await dashboardPreferences.getDashboardConfig(userId, userRole);
    
    res.json({
      success: true,
      dashboard_config: config,
      default_widgets: dashboardPreferences.getDefaultWidgetsForRole(userRole)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Update dashboard configuration
 */
async function updateDashboardConfig(req, res, next) {
  try {
    const userId = req.user.id;
    const { visible_widgets, widget_order, custom_settings } = req.body;
    
    // Build update object with only provided fields
    const updates = {};
    if (visible_widgets !== undefined) updates.visible_widgets = visible_widgets;
    if (widget_order !== undefined) updates.widget_order = widget_order;
    if (custom_settings !== undefined) updates.custom_settings = custom_settings;
    
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one field must be provided for update'
      });
    }
    
    const updatedConfig = await dashboardPreferences.updateDashboardConfig(userId, updates);
    
    res.json({
      success: true,
      message: 'Dashboard configuration updated successfully',
      dashboard_config: updatedConfig
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Toggle widget visibility
 */
async function toggleWidgetVisibility(req, res, next) {
  try {
    const userId = req.user.id;
    const { widget_id, visible } = req.body;
    
    if (!widget_id || visible === undefined) {
      return res.status(400).json({
        success: false,
        message: 'widget_id and visible parameters are required'
      });
    }
    
    const updatedConfig = await dashboardPreferences.toggleWidgetVisibility(userId, widget_id, visible);
    
    res.json({
      success: true,
      message: `Widget ${visible ? 'shown' : 'hidden'} successfully`,
      dashboard_config: updatedConfig
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Reorder widgets
 */
async function reorderWidgets(req, res, next) {
  try {
    const userId = req.user.id;
    const { widget_order } = req.body;
    
    if (!Array.isArray(widget_order) || widget_order.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'widget_order must be a non-empty array'
      });
    }
    
    const updatedConfig = await dashboardPreferences.reorderWidgets(userId, widget_order);
    
    res.json({
      success: true,
      message: 'Widgets reordered successfully',
      dashboard_config: updatedConfig
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Update widget custom settings
 */
async function updateWidgetSettings(req, res, next) {
  try {
    const userId = req.user.id;
    const { widget_id, settings } = req.body;
    
    if (!widget_id || !settings || typeof settings !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'widget_id and settings (object) are required'
      });
    }
    
    const updatedConfig = await dashboardPreferences.updateWidgetSettings(userId, widget_id, settings);
    
    res.json({
      success: true,
      message: 'Widget settings updated successfully',
      dashboard_config: updatedConfig
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Reset dashboard to default configuration
 */
async function resetToDefaults(req, res, next) {
  try {
    const userId = req.user.id;
    const userRole = req.user.role || 'owner';
    
    const defaultConfig = await dashboardPreferences.resetToDefaults(userId, userRole);
    
    res.json({
      success: true,
      message: 'Dashboard reset to default configuration',
      dashboard_config: defaultConfig
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get default widgets for current user's role
 */
async function getDefaultWidgets(req, res, next) {
  try {
    const userRole = req.user.role || 'owner';
    const defaultWidgets = dashboardPreferences.getDefaultWidgetsForRole(userRole);
    
    res.json({
      success: true,
      default_widgets: defaultWidgets,
      role: userRole
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboardConfig,
  updateDashboardConfig,
  toggleWidgetVisibility,
  reorderWidgets,
  updateWidgetSettings,
  resetToDefaults,
  getDefaultWidgets
};
