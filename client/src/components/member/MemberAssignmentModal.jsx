import React, { useEffect, useState } from 'react';
import { FaSpinner, FaCheck, FaTimes } from 'react-icons/fa';
import Modal from '../../../components/common/Modal';
import TrustScoreDisplay from '../../../components/member/TrustScoreDisplay';
import './MemberAssignmentModal.css';

/**
 * MemberAssignmentModal - Modal for assigning service center members to service records
 * 
 * Props:
 * - isOpen: boolean
 * - onClose: function
 * - serviceRecordId: string
 * - serviceCenterId: string
 * - onAssignmentComplete: function (optional) - callback after successful assignment
 * - apiClient: object - API client with member and assignment methods
 */
export default function MemberAssignmentModal({
  isOpen,
  onClose,
  serviceRecordId,
  serviceCenterId,
  onAssignmentComplete,
  apiClient,
}) {
  const [members, setMembers] = useState([]);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState(null);
  const [filterTrust, setFilterTrust] = useState('all');

  useEffect(() => {
    if (!isOpen || !serviceCenterId || !apiClient) {
      return;
    }

    const fetchMembers = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await apiClient.getServiceCenterMembers(serviceCenterId);
        setMembers(data || []);
        setSelectedMembers([]);
      } catch (err) {
        setError(err.message || 'Failed to load members');
      } finally {
        setLoading(false);
      }
    };

    fetchMembers();
  }, [isOpen, serviceCenterId, apiClient]);

  const handleMemberToggle = (memberId) => {
    setSelectedMembers((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const handleAssign = async () => {
    if (selectedMembers.length === 0) {
      setError('Please select at least one member');
      return;
    }

    try {
      setAssigning(true);
      setError(null);

      await apiClient.assignMembersToServiceRecord(
        serviceRecordId,
        selectedMembers
      );

      onAssignmentComplete?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to assign members');
    } finally {
      setAssigning(false);
    }
  };

  const handleSelectAll = () => {
    if (selectedMembers.length === filteredMembers.length) {
      setSelectedMembers([]);
    } else {
      setSelectedMembers(filteredMembers.map((m) => m.member_id));
    }
  };

  const filteredMembers = members.filter((member) => {
    if (filterTrust === 'all') return true;
    const percentage = Math.round((member.trust_score || 0) * 100);
    if (filterTrust === 'green') return percentage >= 70;
    if (filterTrust === 'yellow') return percentage >= 40 && percentage < 70;
    if (filterTrust === 'red') return percentage < 40;
    return true;
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Assign Members to Service Record"
      size="lg"
    >
      <div className="member-assignment-modal">
        {error && (
          <div className="error-message">
            <FaTimes /> {error}
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <FaSpinner className="spinner" />
            <p>Loading team members...</p>
          </div>
        ) : members.length === 0 ? (
          <div className="empty-state">
            <p>No members available in this service center</p>
          </div>
        ) : (
          <>
            <div className="assignment-controls">
              <div className="control-group">
                <label>Filter by Trust Score:</label>
                <select value={filterTrust} onChange={(e) => setFilterTrust(e.target.value)}>
                  <option value="all">All Members ({members.length})</option>
                  <option value="green">
                    Green ({members.filter((m) => Math.round((m.trust_score || 0) * 100) >= 70).length})
                  </option>
                  <option value="yellow">
                    Yellow ({members.filter((m) => {
                      const p = Math.round((m.trust_score || 0) * 100);
                      return p >= 40 && p < 70;
                    }).length})
                  </option>
                  <option value="red">
                    Red ({members.filter((m) => Math.round((m.trust_score || 0) * 100) < 40).length})
                  </option>
                </select>
              </div>

              <button
                className="select-all-btn"
                onClick={handleSelectAll}
                disabled={filteredMembers.length === 0}
              >
                {selectedMembers.length === filteredMembers.length && filteredMembers.length > 0
                  ? 'Deselect All'
                  : 'Select All'}
              </button>
            </div>

            <div className="members-list">
              {filteredMembers.length === 0 ? (
                <div className="empty-filter-state">
                  <p>No members match the selected filter</p>
                </div>
              ) : (
                filteredMembers.map((member) => (
                  <div
                    key={member.member_id}
                    className={`member-item ${selectedMembers.includes(member.member_id) ? 'selected' : ''}`}
                    onClick={() => handleMemberToggle(member.member_id)}
                  >
                    <input
                      type="checkbox"
                      checked={selectedMembers.includes(member.member_id)}
                      onChange={() => handleMemberToggle(member.member_id)}
                      onClick={(e) => e.stopPropagation()}
                    />

                    <div className="member-content">
                      <div className="member-name">{member.member_name}</div>
                      <div className="member-email">{member.member_email}</div>
                      {member.total_assignments !== undefined && (
                        <div className="member-stats">
                          <span>{member.total_assignments} assignments</span>
                          {member.avg_rating && <span>⭐ {member.avg_rating.toFixed(1)}</span>}
                        </div>
                      )}
                    </div>

                    <div className="member-trust">
                      <TrustScoreDisplay
                        score={member.trust_score}
                        size="sm"
                        showPercentage={true}
                        showCategory={false}
                        compact={true}
                      />
                    </div>

                    <div className="checkbox-visual">
                      {selectedMembers.includes(member.member_id) && <FaCheck />}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="assignment-summary">
              <div>
                <strong>{selectedMembers.length}</strong> of {filteredMembers.length} member(s) selected
              </div>
              {selectedMembers.length > 0 && (
                <div className="selected-names">
                  {members
                    .filter((m) => selectedMembers.includes(m.member_id))
                    .map((m) => m.member_name)
                    .join(', ')}
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button className="btn-secondary" onClick={onClose} disabled={assigning}>
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={handleAssign}
                disabled={assigning || selectedMembers.length === 0}
              >
                {assigning ? (
                  <>
                    <FaSpinner style={{ animation: 'spin 1s linear infinite' }} /> Assigning...
                  </>
                ) : (
                  `Assign ${selectedMembers.length} Member${selectedMembers.length !== 1 ? 's' : ''}`
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
