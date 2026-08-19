import React from 'react';
import './UpcomingReminders.css';

// ✅ FIX 1: Format snake_case service types (e.g., oil_change -> Oil Change)
const formatServiceType = (type) => {
  if (!type) return 'Unknown Service';
  if (type.includes('_')) {
    return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return type;
};

// ✅ FIX 2: Safely extract vehicle details (handles nested objects or flat strings)
const getVehicleName = (reminder) => {
  if (reminder.vehicle && typeof reminder.vehicle === 'object') {
    const name = `${reminder.vehicle.make || ''} ${reminder.vehicle.model || ''}`.trim();
    return name || reminder.vehicle.name || 'Unknown Vehicle';
  }
  if (reminder.make && reminder.model) return `${reminder.make} ${reminder.model}`;
  return reminder.vehicle_name || 'Unknown Vehicle';
};

const getVehicleVin = (reminder) => {
  return reminder.vin || reminder.vehicle?.vin || '';
};

const UpcomingReminders = ({ reminders }) => {
  const getUrgencyInfo = (urgency) => {
    switch (urgency) {
      case 'urgent':
        return { class: 'urgent', icon: '🚨', text: 'Due Soon' };
      case 'warning':
        return { class: 'warning', icon: '⚠️', text: 'Upcoming' };
      case 'mileage_due':
        return { class: 'mileage', icon: '📊', text: 'Mileage Due' };
      default:
        return { class: 'normal', icon: '📅', text: 'Scheduled' };
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Not set';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Invalid Date';
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffTime = date - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays < 0) return `${Math.abs(diffDays)} days overdue`;
    if (diffDays <= 7) return `In ${diffDays} days`;
    if (diffDays <= 30) return `In ${Math.ceil(diffDays / 7)} weeks`;
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const sortedReminders = [...(reminders || [])].sort((a, b) => {
    const getUrgencyWeight = (u) => u === 'urgent' ? 3 : u === 'warning' ? 2 : 1;
    return getUrgencyWeight(b.urgency) - getUrgencyWeight(a.urgency);
  });

  if (sortedReminders.length === 0) {
    return (
      <div className="upcoming-reminders empty">
        <div className="empty-state">
          <h3>No upcoming maintenance</h3>
          <p>All your vehicles are up to date! Add maintenance schedules to stay on top of service needs.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="upcoming-reminders">
      <div className="reminders-header">
        <h3>Upcoming Maintenance</h3>
        <span className="reminder-count">{sortedReminders.length} reminder{sortedReminders.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="reminders-list">
        {sortedReminders.map(reminder => {
          const urgency = getUrgencyInfo(reminder.urgency);
          const vehicleName = getVehicleName(reminder);
          const vehicleVin = getVehicleVin(reminder);
          
          return (
            <div key={reminder.id} className={`reminder-card ${urgency.class}`}>
              <div className="reminder-icon">
                {urgency.icon}
              </div>
              
              <div className="reminder-content">
                <div className="reminder-header">
                  {/* ✅ UPDATED: Use formatServiceType */}
                  <h4>{formatServiceType(reminder.service_name || reminder.service_type)}</h4>
                  <span className="urgency-badge">{urgency.text}</span>
                </div>
                
                <div className="reminder-vehicle">
                  {/* ✅ UPDATED: Use safe vehicle helpers */}
                  <strong>{vehicleName}</strong> {vehicleVin && `(${vehicleVin})`}
                </div>
                
                <div className="reminder-details">
                  <div className="detail-item">
                    <span className="label">Next Service:</span>
                    <span className="value">{formatDate(reminder.next_service_date || reminder.next_due_date)}</span>
                  </div>
                  
                  {reminder.next_service_mileage && (
                    <div className="detail-item">
                      <span className="label">At Mileage:</span>
                      <span className="value">{Number(reminder.next_service_mileage).toLocaleString()} km</span>
                    </div>
                  )}
                  
                  {reminder.daily_usage_km && (
                    <div className="detail-item">
                      <span className="label">Daily Usage:</span>
                      <span className="value">{reminder.daily_usage_km} km</span>
                    </div>
                  )}
                </div>
                
                {reminder.description && (
                  <div className="reminder-description">
                    {reminder.description}
                  </div>
                )}
              </div>
              
              <div className="reminder-actions">
                <button className="schedule-btn">
                  Schedule Service
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="reminders-summary">
        <div className="summary-stats">
          <div className="stat">
            <span className="stat-number urgent">
              {sortedReminders.filter(r => r.urgency === 'urgent').length}
            </span>
            <span className="stat-label">Due Soon</span>
          </div>
          <div className="stat">
            <span className="stat-number warning">
              {sortedReminders.filter(r => r.urgency === 'warning').length}
            </span>
            <span className="stat-label">Upcoming</span>
          </div>
          <div className="stat">
            <span className="stat-number normal">
              {sortedReminders.filter(r => r.urgency !== 'urgent' && r.urgency !== 'warning').length}
            </span>
            <span className="stat-label">Scheduled</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UpcomingReminders;