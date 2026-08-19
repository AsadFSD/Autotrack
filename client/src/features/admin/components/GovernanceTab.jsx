import React, { useEffect, useState } from 'react';
import { adminAPI } from '../adminAPI';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';
import Modal from '../../../components/common/Modal';
import Loader from '../../../components/common/Loader';
import { FaFlag, FaBan, FaCheckCircle, FaShieldAlt, FaExclamationTriangle } from 'react-icons/fa';

const GovernanceTab = () => {
  const [flaggedMembers, setFlaggedMembers] = useState([]);
  const [suspendedCenters, setSuspendedCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSubtab, setActiveSubtab] = useState('members');
  const [reason, setReason] = useState('');
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [targetCenterId, setTargetCenterId] = useState(null);

  useEffect(() => {
    fetchGovernanceData();
  }, []);

  const fetchGovernanceData = async () => {
    try {
      setLoading(true);
      const [members, centers] = await Promise.all([
        adminAPI.getFlaggedMembers().catch(() => ({ members: [] })),
        adminAPI.getSuspendedCenters().catch(() => ({ centers: [] }))
      ]);
      setFlaggedMembers(members?.members || []);
      setSuspendedCenters(centers?.centers || []);
    } catch (err) {
      console.error('Error fetching governance data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUnflagMember = async (memberId) => {
    try {
      await adminAPI.unflagMember(memberId);
      fetchGovernanceData();
    } catch (err) {
      console.error('Error unflagging member:', err);
      alert('Failed to unflag member');
    }
  };

  const handleOpenSuspendModal = (centerId) => {
    setTargetCenterId(centerId);
    setReason('');
    setSuspendModalOpen(true);
  };

  const handleConfirmSuspend = async () => {
    if (!reason.trim()) {
      alert('Please provide a suspension reason');
      return;
    }
    try {
      await adminAPI.suspendServiceCenter(targetCenterId, { reason });
      setSuspendModalOpen(false);
      setTargetCenterId(null);
      setReason('');
      fetchGovernanceData();
    } catch (err) {
      console.error('Error suspending center:', err);
      alert('Failed to suspend center');
    }
  };

  const handleReactivateCenter = async (centerId) => {
    try {
      await adminAPI.reactivateServiceCenter(centerId);
      fetchGovernanceData();
    } catch (err) {
      console.error('Error reactivating center:', err);
      alert('Failed to reactivate center');
    }
  };

  if (loading) return <Loader />;

  return (
    <div className="space-y-6">
      {/* Subtab navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubtab('members')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            activeSubtab === 'members'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <FaFlag className="text-xs" />
          <span>Flagged Members ({flaggedMembers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubtab('suspended')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
            activeSubtab === 'suspended'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <FaBan className="text-xs" />
          <span>Suspended Centers ({suspendedCenters.length})</span>
        </button>
      </div>

      {/* Flagged Members View */}
      {activeSubtab === 'members' && (
        <div className="space-y-4">
          {flaggedMembers.length === 0 ? (
            <div className="p-8 text-center bg-emerald-50 border border-emerald-200 rounded-2xl">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <FaCheckCircle className="text-xl" />
              </div>
              <h4 className="text-base font-bold text-emerald-900">Zero Flagged Members</h4>
              <p className="text-xs text-emerald-700 mt-1">All members are compliant with community guidelines and policies.</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {flaggedMembers.map((member) => (
                <div key={member.id} className="p-4 bg-white border-l-4 border-l-rose-500 border border-slate-200 rounded-xl shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        {member.user?.first_name} {member.user?.last_name || member.user?.email || 'Flagged User'}
                      </h4>
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-100 text-rose-700 rounded-full">
                        Flagged for Review
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Role: <strong className="text-slate-700 capitalize">{member.role || 'Member'}</strong> • Service Center: <strong className="text-slate-700">{member.service_center_id || 'Global'}</strong>
                    </p>
                    {member.reason && (
                      <p className="text-xs text-rose-600 font-medium mt-1">
                        Reason: {member.reason}
                      </p>
                    )}
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleUnflagMember(member.id)}
                    className="shrink-0"
                  >
                    <FaCheckCircle className="mr-1.5" /> Remove Flag
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Suspended Service Centers View */}
      {activeSubtab === 'suspended' && (
        <div className="space-y-4">
          {suspendedCenters.length === 0 ? (
            <div className="p-8 text-center bg-emerald-50 border border-emerald-200 rounded-2xl">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <FaShieldAlt className="text-xl" />
              </div>
              <h4 className="text-base font-bold text-emerald-900">No Suspended Service Centers</h4>
              <p className="text-xs text-emerald-700 mt-1">All registered workshop locations are active and operational.</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {suspendedCenters.map((center) => (
                <div key={center.id} className="p-4 bg-white border-l-4 border-l-amber-500 border border-slate-200 rounded-xl shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900">{center.name || 'Workshop Location'}</h4>
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded-full">
                        Suspended
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      City: <strong className="text-slate-700">{center.city || 'N/A'}</strong> • Address: <strong className="text-slate-700">{center.address || 'On file'}</strong>
                    </p>
                    {center.suspension_reason && (
                      <p className="text-xs text-amber-700 font-medium mt-1">
                        Reason: {center.suspension_reason}
                      </p>
                    )}
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleReactivateCenter(center.id)}
                    className="shrink-0 text-blue-600 hover:text-blue-700"
                  >
                    <FaCheckCircle className="mr-1.5 text-emerald-500" /> Reactivate Center
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Suspend Confirmation Modal */}
      <Modal
        isOpen={suspendModalOpen}
        onClose={() => setSuspendModalOpen(false)}
        title="Suspend Service Center"
        size="sm"
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-600">
            Please enter a formal reason for temporarily suspending this workshop location.
          </p>
          <textarea
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={3}
            placeholder="Suspension reason (compliance, customer complaint, etc.)..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setSuspendModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmSuspend}>
              Confirm Suspension
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default GovernanceTab;
