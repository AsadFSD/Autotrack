/**
 * Dashboard Preferences Service
 * Handles dashboard configuration, widget visibility, and customization
 */

const { pool } = require('../config/db');

/**
 * Default dashboard widgets for each role
 */
const DEFAULT_WIDGETS_BY_ROLE = {
  owner: [
    { id: 'vehicle_count', label: 'Vehicle Count', visible: true, position: 0, type: 'stat' },
    { id: 'pending_transfers', label: 'Pending Transfers', visible: true, position: 1, type: 'stat' },
    { id: 'maintenance_reminders', label: 'Maintenance Reminders', visible: true, position: 2, type: 'list' },
    { id: 'recent_services', label: 'Recent Services', visible: true, position: 3, type: 'list' },
    { id: 'vehicle_health', label: 'Vehicle Health', visible: true, position: 4, type: 'chart' },
    { id: 'upcoming_events', label: 'Upcoming Events', visible: false, position: 5, type: 'calendar' },
    { id: 'notifications', label: 'Notifications', visible: false, position: 6, type: 'feed' }
  ],
  service_center: [
    { id: 'pending_services', label: 'Pending Services', visible: true, position: 0, type: 'stat' },
    { id: 'assigned_teams', label: 'Assigned Teams', visible: true, position: 1, type: 'stat' },
    { id: 'branch_performance', label: 'Branch Performance', visible: true, position: 2, type: 'chart' },
    { id: 'member_workload', label: 'Member Workload', visible: true, position: 3, type: 'list' },
    { id: 'recent_assignments', label: 'Recent Assignments', visible: true, position: 4, type: 'list' },
    { id: 'capacity_alerts', label: 'Capacity Alerts', visible: false, position: 5, type: 'alert' },
    { id: 'revenue_tracking', label: 'Revenue Tracking', visible: false, position: 6, type: 'chart' }
  ],
  admin: [
    { id: 'system_stats', label: 'System Stats', visible: true, position: 0, type: 'stat' },
    { id: 'user_analytics', label: 'User Analytics', visible: true, position: 1, type: 'chart' },
    { id: 'flagged_members', label: 'Flagged Members', visible: true, position: 2, type: 'list' },
    { id: 'service_center_performance', label: 'Service Center Performance', visible: true, position: 3, type: 'table' },
    { id: 'verification_queue', label: 'Verification Queue', visible: true, position: 4, type: 'list' },
    { id: 'audit_logs', label: 'Audit Logs', visible: false, position: 5, type: 'list' },
    { id: 'system_health', label: 'System Health', visible: false, position: 6, type: 'gauge' },
    { id: 'revenue_reports', label: 'Revenue Reports', visible: false, position: 7, type: 'chart' }
  ]
};

/**
 * Get dashboard configuration for a user
 * @param {string} userId - User ID
 * @param {string} userRole - User role for defaults
 * @returns {Promise<Object>} Dashboard configuration
 */
async function getDashboardConfig(userId, userRole = 'owner') {
  try {
    const { rows } = await pool.query(
      'SELECT dashboard_config FROM users WHERE id = $1',
      [userId]
    );
    
    if (!rows[0]) {
      throw new Error('User not found');
    }
    
    let config = rows[0].dashboard_config || {};
    
    // Initialize with defaults if not set
    if (!config.visible_widgets || config.visible_widgets.length === 0) {
      const roleDefaults = DEFAULT_WIDGETS_BY_ROLE[userRole] || DEFAULT_WIDGETS_BY_ROLE.owner;
      config = {
        visible_widgets: roleDefaults.map(w => w.id),
        widget_order: roleDefaults.sort((a, b) => a.position - b.position).map(w => w.id),
        widget_details: roleDefaults,
        custom_settings: {},
        last_modified: new Date().toISOString()
      };
    }
    
    return config;
  } catch (err) {
    console.error('[Dashboard] Error fetching config for user:', err.message);
    throw err;
  }
}

/**
 * Update dashboard configuration for a user
 * @param {string} userId - User ID
 * @param {Object} updates - Configuration updates (visible_widgets, widget_order, custom_settings)
 * @returns {Promise<Object>} Updated configuration
 */
async function updateDashboardConfig(userId, updates) {
  try {
    // Get current config
    const current = await getDashboardConfig(userId);
    
    // Merge updates
    const updated = {
      ...current,
      ...updates,
      last_modified: new Date().toISOString()
    };
    
    // Update in database
    const { rows } = await pool.query(
      `UPDATE users 
       SET dashboard_config = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING dashboard_config`,
      [JSON.stringify(updated), userId]
    );
    
    return rows[0]?.dashboard_config || updated;
  } catch (err) {
    console.error('[Dashboard] Error updating config for user:', err.message);
    throw err;
  }
}

/**
 * Toggle widget visibility
 * @param {string} userId - User ID
 * @param {string} widgetId - Widget ID
 * @param {boolean} visible - New visibility state
 * @returns {Promise<Object>} Updated configuration
 */
async function toggleWidgetVisibility(userId, widgetId, visible) {
  try {
    const config = await getDashboardConfig(userId);
    
    const visibleWidgets = config.visible_widgets || [];
    const isCurrentlyVisible = visibleWidgets.includes(widgetId);
    
    if (visible && !isCurrentlyVisible) {
      visibleWidgets.push(widgetId);
    } else if (!visible && isCurrentlyVisible) {
      visibleWidgets.splice(visibleWidgets.indexOf(widgetId), 1);
    }
    
    return updateDashboardConfig(userId, { visible_widgets: visibleWidgets });
  } catch (err) {
    console.error('[Dashboard] Error toggling widget visibility:', err.message);
    throw err;
  }
}

/**
 * Reorder widgets
 * @param {string} userId - User ID
 * @param {Array<string>} newOrder - New widget order (array of widget IDs)
 * @returns {Promise<Object>} Updated configuration
 */
async function reorderWidgets(userId, newOrder) {
  try {
    if (!Array.isArray(newOrder) || newOrder.length === 0) {
      throw new Error('Widget order must be a non-empty array');
    }
    
    return updateDashboardConfig(userId, { widget_order: newOrder });
  } catch (err) {
    console.error('[Dashboard] Error reordering widgets:', err.message);
    throw err;
  }
}

/**
 * Update widget custom settings
 * @param {string} userId - User ID
 * @param {string} widgetId - Widget ID
 * @param {Object} settings - Custom settings for the widget
 * @returns {Promise<Object>} Updated configuration
 */
async function updateWidgetSettings(userId, widgetId, settings) {
  try {
    const config = await getDashboardConfig(userId);
    
    if (!config.custom_settings) {
      config.custom_settings = {};
    }
    
    config.custom_settings[widgetId] = {
      ...(config.custom_settings[widgetId] || {}),
      ...settings
    };
    
    return updateDashboardConfig(userId, { custom_settings: config.custom_settings });
  } catch (err) {
    console.error('[Dashboard] Error updating widget settings:', err.message);
    throw err;
  }
}

/**
 * Reset dashboard to defaults for a role
 * @param {string} userId - User ID
 * @param {string} userRole - User role
 * @returns {Promise<Object>} Default configuration
 */
async function resetToDefaults(userId, userRole = 'owner') {
  try {
    const roleDefaults = DEFAULT_WIDGETS_BY_ROLE[userRole] || DEFAULT_WIDGETS_BY_ROLE.owner;
    
    const defaultConfig = {
      visible_widgets: roleDefaults.map(w => w.id),
      widget_order: roleDefaults.sort((a, b) => a.position - b.position).map(w => w.id),
      widget_details: roleDefaults,
      custom_settings: {},
      last_modified: new Date().toISOString()
    };
    
    return updateDashboardConfig(userId, defaultConfig);
  } catch (err) {
    console.error('[Dashboard] Error resetting to defaults:', err.message);
    throw err;
  }
}

/**
 * Get default widgets for a role
 * @param {string} userRole - User role
 * @returns {Array} Default widget list
 */
function getDefaultWidgetsForRole(userRole = 'owner') {
  return DEFAULT_WIDGETS_BY_ROLE[userRole] || DEFAULT_WIDGETS_BY_ROLE.owner;
}

module.exports = {
  DEFAULT_WIDGETS_BY_ROLE,
  getDashboardConfig,
  updateDashboardConfig,
  toggleWidgetVisibility,
  reorderWidgets,
  updateWidgetSettings,
  resetToDefaults,
  getDefaultWidgetsForRole
};
