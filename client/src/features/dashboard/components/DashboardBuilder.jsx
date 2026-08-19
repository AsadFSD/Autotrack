import React, { useEffect, useState } from 'react';
import { FaSpinner, FaEye, FaEyeSlash, FaCog, FaUndo, FaGripVertical } from 'react-icons/fa';
import './DashboardBuilder.css';

/**
 * DashboardBuilder - Allows users to customize their dashboard layout
 * 
 * Props:
 * - serviceCenterId: string (optional) - for service center specific widgets
 * - onConfigChange: function (optional) - callback when config changes
 * - apiClient: object - API client with dashboard methods
 */
export default function DashboardBuilder({
  serviceCenterId,
  onConfigChange,
  apiClient,
}) {
  const [config, setConfig] = useState(null);
  const [defaults, setDefaults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draggedWidget, setDraggedWidget] = useState(null);
  const [editingWidget, setEditingWidget] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (!apiClient) {
      setLoading(false);
      return;
    }

    const fetchConfig = async () => {
      try {
        setLoading(true);
        const [configData, defaultsData] = await Promise.all([
          apiClient.getDashboardConfig(),
          apiClient.getDefaultWidgets(),
        ]);
        setConfig(configData);
        setDefaults(defaultsData || []);
      } catch (err) {
        setMessage({ type: 'error', text: 'Failed to load dashboard config' });
      } finally {
        setLoading(false);
      }
    };

    fetchConfig();
  }, [apiClient]);

  const handleToggleWidget = async (widgetId) => {
    if (!config) return;

    const isVisible = (config.visible_widgets || []).includes(widgetId);
    
    try {
      setSaving(true);
      const updated = await apiClient.toggleWidgetVisibility(widgetId, !isVisible);
      setConfig(updated);
      onConfigChange?.(updated);
      setMessage({ type: 'success', text: `Widget ${isVisible ? 'hidden' : 'shown'}` });
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to update widget visibility' });
    } finally {
      setSaving(false);
    }
  };

  const handleDragStart = (e, widgetId) => {
    setDraggedWidget(widgetId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e, targetWidgetId) => {
    e.preventDefault();
    if (!draggedWidget || !config) return;

    const widgetOrder = config.widget_order || [];
    const dragIndex = widgetOrder.indexOf(draggedWidget);
    const targetIndex = widgetOrder.indexOf(targetWidgetId);

    if (dragIndex === -1 || targetIndex === -1) return;

    const newOrder = [...widgetOrder];
    newOrder.splice(dragIndex, 1);
    newOrder.splice(targetIndex, 0, draggedWidget);

    try {
      setSaving(true);
      const updated = await apiClient.reorderWidgets(newOrder);
      setConfig(updated);
      onConfigChange?.(updated);
      setMessage({ type: 'success', text: 'Widget order updated' });
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to reorder widgets' });
    } finally {
      setSaving(false);
      setDraggedWidget(null);
    }
  };

  const handleUpdateWidgetSettings = async (widgetId, settings) => {
    if (!config) return;

    try {
      setSaving(true);
      const updated = await apiClient.updateWidgetSettings(widgetId, settings);
      setConfig(updated);
      setEditingWidget(null);
      onConfigChange?.(updated);
      setMessage({ type: 'success', text: 'Widget settings saved' });
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to save widget settings' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm('Are you sure? This will restore your dashboard to default settings.')) {
      return;
    }

    try {
      setSaving(true);
      const updated = await apiClient.resetDashboardToDefaults();
      setConfig(updated);
      onConfigChange?.(updated);
      setMessage({ type: 'success', text: 'Dashboard reset to defaults' });
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to reset dashboard' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-builder-loading">
        <FaSpinner className="spinner" />
        <p>Loading dashboard settings...</p>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="dashboard-builder-error">
        <p>Failed to load dashboard configuration</p>
      </div>
    );
  }

  const visibleWidgets = config.visible_widgets || [];
  const widgetOrder = config.widget_order || [];

  // Get visible widgets in order
  const orderedVisibleWidgets = widgetOrder
    .filter((id) => visibleWidgets.includes(id))
    .map((id) => defaults.find((w) => w.id === id))
    .filter(Boolean);

  // Get hidden widgets
  const hiddenWidgets = defaults.filter((w) => !visibleWidgets.includes(w.id));

  return (
    <div className="dashboard-builder">
      {message && (
        <div className={`message-alert message-${message.type}`}>
          {message.text}
          <button onClick={() => setMessage(null)}>×</button>
        </div>
      )}

      <div className="builder-header">
        <div>
          <h2>Dashboard Customization</h2>
          <p>Drag to reorder, click the eye icon to show/hide widgets</p>
        </div>
        <button
          onClick={handleResetDefaults}
          disabled={saving}
          className="reset-button"
          title="Reset to default layout"
        >
          <FaUndo /> Reset Defaults
        </button>
      </div>


      <div className="widgets-section">
        <h3>Visible Widgets ({orderedVisibleWidgets.length})</h3>
        <div className="widgets-list">
          {orderedVisibleWidgets.length === 0 ? (
            <div className="empty-state">
              <p>No visible widgets. Show widgets below to add them.</p>
            </div>
          ) : (
            orderedVisibleWidgets.map((widget) => (
              <div
                key={widget.id}
                draggable
                onDragStart={(e) => handleDragStart(e, widget.id)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, widget.id)}
                className="widget-card"
              >
                <div className="widget-header">
                  <div className="widget-drag">
                    <FaGripVertical />
                  </div>
                  <div className="widget-info">
                    <div className="widget-name">{widget.label}</div>
                    <div className="widget-type">{widget.type}</div>
                  </div>
                  <div className="widget-actions">
                    <button
                      onClick={() => handleToggleWidget(widget.id)}
                      disabled={saving}
                      title="Hide widget"
                      className="action-btn hide-btn"
                    >
                      <FaEye />
                    </button>
                    {widget.type !== 'static' && (
                      <button
                        onClick={() => setEditingWidget(widget.id)}
                        disabled={saving}
                        title="Configure widget settings"
                        className="action-btn config-btn"
                      >
                        <FaCog />
                      </button>
                    )}
                  </div>
                </div>

                {editingWidget === widget.id && (
                  <WidgetSettingsEditor
                    widget={widget}
                    currentSettings={config.custom_settings?.[widget.id] || {}}
                    onSave={(settings) => handleUpdateWidgetSettings(widget.id, settings)}
                    onCancel={() => setEditingWidget(null)}
                    saving={saving}
                  />
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {hiddenWidgets.length > 0 && (
        <div className="widgets-section">
          <h3>Hidden Widgets ({hiddenWidgets.length})</h3>
          <div className="widgets-list hidden">
            {hiddenWidgets.map((widget) => (
              <div key={widget.id} className="widget-card hidden-widget">
                <div className="widget-header">
                  <div className="widget-info">
                    <div className="widget-name">{widget.label}</div>
                    <div className="widget-type">{widget.type}</div>
                  </div>
                  <button
                    onClick={() => handleToggleWidget(widget.id)}
                    disabled={saving}
                    title="Show widget"
                    className="action-btn show-btn"
                  >
                    <FaEyeSlash />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * WidgetSettingsEditor - Editor for widget-specific settings
 */
function WidgetSettingsEditor({
  widget,
  currentSettings,
  onSave,
  onCancel,
  saving,
}) {
  const [settings, setSettings] = useState(currentSettings);

  const handleChange = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const renderSettingControl = (key, setting) => {
    const value = settings[key];

    switch (setting.type) {
      case 'boolean':
        return (
          <label key={key} className="setting-checkbox">
            <input
              type="checkbox"
              checked={value || false}
              onChange={(e) => handleChange(key, e.target.checked)}
            />
            {setting.label}
          </label>
        );

      case 'number':
        return (
          <div key={key} className="setting-control">
            <label>{setting.label}</label>
            <input
              type="number"
              value={value || setting.default || 0}
              onChange={(e) => handleChange(key, parseInt(e.target.value))}
              min={setting.min}
              max={setting.max}
            />
          </div>
        );

      case 'select':
        return (
          <div key={key} className="setting-control">
            <label>{setting.label}</label>
            <select
              value={value || setting.default || ''}
              onChange={(e) => handleChange(key, e.target.value)}
            >
              {setting.options?.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        );

      default:
        return null;
    }
  };

  const widgetSettings = widget.settings || {};

  return (
    <div className="widget-settings-editor">
      <div className="settings-form">
        {Object.keys(widgetSettings).length === 0 ? (
          <p style={{ color: '#94a3b8', fontSize: '0.875rem' }}>No settings available for this widget</p>
        ) : (
          Object.entries(widgetSettings).map(([key, setting]) =>
            renderSettingControl(key, setting)
          )
        )}
      </div>
      <div className="settings-actions">
        <button onClick={onCancel} disabled={saving} className="btn-secondary">
          Cancel
        </button>
        <button
          onClick={() => onSave(settings)}
          disabled={saving}
          className="btn-primary"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
}
