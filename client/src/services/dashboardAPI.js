import axiosInstance from './axiosInstance';

/**
 * Dashboard API Integration
 * Handles all dashboard customization endpoints
 */
export const dashboardAPI = {
  /**
   * Get current user's dashboard configuration
   * @returns {Promise<{visible_widgets: string[], widget_order: string[], custom_settings: object}>}
   */
  getDashboardConfig: async () => {
    const response = await axiosInstance.get('/dashboard/config');
    return response.data.data || response.data;
  },

  /**
   * Update dashboard configuration
   * @param {object} config - Updated config object
   * @returns {Promise}
   */
  updateDashboardConfig: async (config) => {
    const response = await axiosInstance.put('/dashboard/config', config);
    return response.data.data || response.data;
  },

  /**
   * Toggle widget visibility
   * @param {string} widgetId - Widget ID to toggle
   * @param {boolean} visible - Whether to show or hide
   * @returns {Promise}
   */
  toggleWidgetVisibility: async (widgetId, visible) => {
    const response = await axiosInstance.post('/dashboard/widgets/toggle', {
      widget_id: widgetId,
      visible,
    });
    return response.data.data || response.data;
  },

  /**
   * Reorder widgets
   * @param {string[]} newOrder - New widget order array
   * @returns {Promise}
   */
  reorderWidgets: async (newOrder) => {
    const response = await axiosInstance.post('/dashboard/widgets/reorder', {
      widget_order: newOrder,
    });
    return response.data.data || response.data;
  },

  /**
   * Update widget custom settings
   * @param {string} widgetId - Widget ID
   * @param {object} settings - Widget-specific settings
   * @returns {Promise}
   */
  updateWidgetSettings: async (widgetId, settings) => {
    const response = await axiosInstance.post('/dashboard/widgets/settings', {
      widget_id: widgetId,
      settings,
    });
    return response.data.data || response.data;
  },

  /**
   * Reset dashboard to role defaults
   * @returns {Promise}
   */
  resetDashboardToDefaults: async () => {
    const response = await axiosInstance.post('/dashboard/reset');
    return response.data.data || response.data;
  },

  /**
   * Get default widgets for current user's role
   * @returns {Promise<Array>} Array of default widget definitions
   */
  getDefaultWidgets: async () => {
    const response = await axiosInstance.get('/dashboard/defaults');
    return response.data.data || response.data;
  },
};

/**
 * Member API Integration
 * Handles member metrics and assignments
 */
export const memberAPI = {
  /**
   * Get service center members
   * @param {string} serviceCenterId - Service center ID
   * @returns {Promise<Array>}
   */
  getServiceCenterMembers: async (serviceCenterId) => {
    const response = await axiosInstance.get(
      `/admin/service-centers/${serviceCenterId}/members`
    );
    return response.data.data || response.data;
  },

  /**
   * Get member productivity metrics
   * @param {string} memberId - Member ID
   * @returns {Promise<object>}
   */
  getMemberProductivityMetrics: async (memberId) => {
    const response = await axiosInstance.get(
      `/admin/service-centers/members/${memberId}/productivity`
    );
    return response.data.data || response.data;
  },

  /**
   * Get all members of a service center with metrics
   * @param {string} serviceCenterId - Service center ID
   * @returns {Promise<Array>}
   */
  getServiceCenterMemberMetrics: async (serviceCenterId) => {
    const response = await axiosInstance.get(
      `/admin/service-centers/${serviceCenterId}/member-metrics`
    );
    return response.data.data || response.data;
  },

  /**
   * Assign members to a service record
   * @param {string} serviceRecordId - Service record ID
   * @param {string[]} memberIds - Array of member IDs to assign
   * @returns {Promise}
   */
  assignMembersToServiceRecord: async (serviceRecordId, memberIds) => {
    const response = await axiosInstance.post(
      `/service-records/${serviceRecordId}/assign-members`,
      { member_ids: memberIds }
    );
    return response.data.data || response.data;
  },

  /**
   * Get assigned members for a service record
   * @param {string} serviceRecordId - Service record ID
   * @returns {Promise<Array>}
   */
  getServiceRecordAssignments: async (serviceRecordId) => {
    const response = await axiosInstance.get(
      `/service-records/${serviceRecordId}/assignments`
    );
    return response.data.data || response.data;
  },
};

/**
 * Trust Score API Integration
 * Handles trust score related endpoints
 */
export const trustScoreAPI = {
  /**
   * Get member trust score breakdown
   * @param {string} memberId - Member ID
   * @returns {Promise<object>} Trust score and breakdown metrics
   */
  getMemberTrustScore: async (memberId) => {
    const response = await axiosInstance.get(
      `/admin/service-centers/members/${memberId}/trust-score`
    );
    return response.data.data || response.data;
  },

  /**
   * Get all trust score metrics for service center
   * @param {string} serviceCenterId - Service center ID
   * @returns {Promise<Array>}
   */
  getServiceCenterTrustScores: async (serviceCenterId) => {
    const response = await axiosInstance.get(
      `/admin/service-centers/${serviceCenterId}/trust-scores`
    );
    return response.data.data || response.data;
  },
};

/**
 * Service Record API Integration
 * Handles service record operations
 */
export const serviceRecordAPI = {
  /**
   * Delete a service record
   * @param {string} serviceRecordId - Service record ID
   * @returns {Promise}
   */
  deleteServiceRecord: async (serviceRecordId) => {
    const response = await axiosInstance.delete(
      `/service-records/${serviceRecordId}`
    );
    return response.data.data || response.data;
  },

  /**
   * Update a service record
   * @param {string} serviceRecordId - Service record ID
   * @param {object} data - Updated data
   * @returns {Promise}
   */
  updateServiceRecord: async (serviceRecordId, data) => {
    const response = await axiosInstance.put(
      `/service-records/${serviceRecordId}`,
      data
    );
    return response.data.data || response.data;
  },

  /**
   * Get service record details
   * @param {string} serviceRecordId - Service record ID
   * @returns {Promise}
   */
  getServiceRecord: async (serviceRecordId) => {
    const response = await axiosInstance.get(
      `/service-records/${serviceRecordId}`
    );
    return response.data.data || response.data;
  },
};
