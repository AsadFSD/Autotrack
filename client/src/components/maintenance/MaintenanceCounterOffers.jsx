import React, { useState, useEffect, useCallback } from 'react';
import { ChevronDown, Clock, MapPin, Check, X, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import './MaintenanceCounterOffers.css';

export default function MaintenanceCounterOffers({ vehicleId, onSuggestionAccepted }) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState({});
  const [processingId, setProcessingId] = useState(null);

  const fetchSuggestions = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/maintenance/suggestions/${vehicleId}`);
      setSuggestions(response.data.suggestions || []);
    } catch (err) {
      console.error('Error fetching suggestions:', err);
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    if (vehicleId) {
      fetchSuggestions();
    }
  }, [vehicleId, fetchSuggestions]);

  const handleAccept = async (suggestionId) => {
    setProcessingId(suggestionId);
    try {
      const response = await api.post(`/maintenance/suggestions/${suggestionId}/accept`);
      
      if (response.data.success) {
        setSuggestions(prev => prev.filter(s => s.id !== suggestionId));

        if (onSuggestionAccepted) {
          onSuggestionAccepted(response.data.confirmation);
        }
      }
    } catch (err) {
      console.error('Error accepting suggestion:', err);
      alert('Failed to accept suggestion. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (suggestionId) => {
    setProcessingId(suggestionId);
    try {
      const response = await api.post(`/maintenance/suggestions/${suggestionId}/reject`, {
        reason: rejectionReason[suggestionId] || 'User declined'
      });

      if (response.data.success) {
        setSuggestions(prev => prev.filter(s => s.id !== suggestionId));
        setRejectionReason(prev => ({ ...prev, [suggestionId]: '' }));
      }
    } catch (err) {
      console.error('Error rejecting suggestion:', err);
      alert('Failed to reject suggestion. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="maintenance-counter-offers loading">
        <p>Loading available time slots...</p>
      </div>
    );
  }

  if (suggestions.length === 0) {
    return null; // Don't show if no suggestions
  }

  return (
    <div className="maintenance-counter-offers">
      <div className="header">
        <h3>
          <AlertCircle size={20} />
          Alternative Time Slots Available
        </h3>
        <p className="subtitle">Your preferred time is fully booked. Select from these alternatives:</p>
      </div>

      <div className="suggestions-list">
        {suggestions.map((suggestion) => (
          <div key={suggestion.id} className="suggestion-card">
            <button
              className="suggestion-header"
              onClick={() => setExpandedId(expandedId === suggestion.id ? null : suggestion.id)}
            >
              <div className="left-section">
                <div className="time-info">
                  <Clock size={18} />
                  <div>
                    <div className="date-time">
                      {new Date(suggestion.dateTime).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                    <div className="label">{suggestion.label}</div>
                  </div>
                </div>
              </div>

              <div className="right-section">
                <div className="priority-badge" style={{
                  backgroundColor: suggestion.priorityScore >= 80 ? '#10b981' : 
                                   suggestion.priorityScore >= 60 ? '#f59e0b' : '#ef4444'
                }}>
                  {suggestion.priorityScore.toFixed(0)} pts
                </div>
                <ChevronDown 
                  size={20} 
                  className={`chevron ${expandedId === suggestion.id ? 'open' : ''}`}
                />
              </div>
            </button>

            {expandedId === suggestion.id && (
              <div className="suggestion-details">
                <div className="detail-section">
                  <h4>Appointment Details</h4>
                  <div className="detail-item">
                    <span className="label">Date & Time:</span>
                    <span className="value">
                      {new Date(suggestion.dateTime).toLocaleString()}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="label">Service Center:</span>
                    <span className="value">{suggestion.branchName}</span>
                  </div>
                  <div className="detail-item">
                    <span className="label">Distance:</span>
                    <span className="value">{suggestion.distance.toFixed(1)} km</span>
                  </div>
                  <div className="detail-item">
                    <span className="label">Availability:</span>
                    <span className="value availability-good">{suggestion.estimatedWaitTime}</span>
                  </div>
                </div>

                <div className="detail-section">
                  <h4>Why This Time</h4>
                  <p className="reason-text">{suggestion.reason}</p>
                </div>

                <div className="action-buttons">
                  <button
                    className="btn-accept"
                    onClick={() => handleAccept(suggestion.id)}
                    disabled={processingId === suggestion.id}
                  >
                    <Check size={18} />
                    {processingId === suggestion.id ? 'Confirming...' : 'Accept & Book'}
                  </button>
                  
                  <button
                    className="btn-reject"
                    onClick={() => setExpandedId(null)}
                    disabled={processingId === suggestion.id}
                  >
                    <X size={18} />
                    Not Interested
                  </button>
                </div>

                {processingId === suggestion.id && (
                  <div className="processing-message">
                    Processing your request...
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="info-box">
        <AlertCircle size={16} />
        <p>
          These alternative slots are automatically matched based on availability, distance, and your preferences.
          Slots expire in 24 hours.
        </p>
      </div>
    </div>
  );
}
