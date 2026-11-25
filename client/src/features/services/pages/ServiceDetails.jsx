import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Wrench,
  Car,
  ChevronLeft,
  Calendar,
  Gauge,
  FileText,
  UserCheck,
  Edit3,
  Trash2,
  Building2,
  ShieldCheck,
  MapPin,
  ArrowRight,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { servicesAPI } from '../servicesAPI';
import { useAuth } from '../../../hooks/useAuth';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';

export default function ServiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editError, setEditError] = useState(null);
  const [feedbackNotice, setFeedbackNotice] = useState('');

  const [editFormData, setEditFormData] = useState({
    service_type: '',
    description: '',
    mileage: '',
    cost: '',
    parts_replaced: '',
    technician_name: '',
  });

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignTechnicianName, setAssignTechnicianName] = useState('');
  const [assignMemberId, setAssignMemberId] = useState('');
  const [workshopMembers, setWorkshopMembers] = useState([]);
  const [assignMode, setAssignMode] = useState('manual');
  const [assignError, setAssignError] = useState(null);

  const fetchService = useCallback(async () => {
    setLoading(true);
    try {
      const data = await servicesAPI.getById(id);
      setService(data);
      const currentTech = data.assigned_members?.[0]?.member_name || data.technician_name || '';
      const currentMemberId = data.assigned_members?.[0]?.member_id || '';
      setEditFormData({
        service_type: data.service_type || '',
        description: data.description || data.notes || '',
        mileage: data.mileage || '',
        cost: data.cost || '',
        parts_replaced: data.parts_replaced || '',
        technician_name: currentTech,
      });
      setAssignTechnicianName(currentTech);
      setAssignMemberId(currentMemberId);
    } catch (err) {
      console.error('Failed to fetch service:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  useEffect(() => {
    const loadMembers = async () => {
      try {
        const members = await servicesAPI.getWorkshopMembers();
        if (Array.isArray(members) && members.length > 0) {
          setWorkshopMembers(members);
          setAssignMode('select');
        }
      } catch {
      }
    };
    loadMembers();
  }, []);

  const canEditDelete = () => {
    if (!user) return false;
    const role = String(user.role || '').toUpperCase();
    return role === 'ADMIN' || ['SERVICE_CENTER', 'MECHANIC'].includes(role) || user.id === service?.created_by;
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSaveEdit = async (e) => {
    if (e) e.preventDefault();
    setIsSubmitting(true);
    setEditError(null);
    try {
      const updated = await servicesAPI.update(id, editFormData);
      setService(updated);
      setShowEditModal(false);
      setFeedbackNotice('Service record updated successfully!');
      setTimeout(() => setFeedbackNotice(''), 4000);
    } catch (err) {
      setEditError(err.response?.data?.error || err.response?.data?.message || 'Failed to update service');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAssignment = async (e) => {
    if (e) e.preventDefault();
    setIsSubmitting(true);
    setAssignError(null);
    try {
      await servicesAPI.assignTechnician(id, {
        technician_name: assignTechnicianName.trim(),
        member_id: assignMemberId || null,
      });
      await fetchService();
      setShowAssignModal(false);
      setFeedbackNotice('Staff technician assignment saved successfully!');
      setTimeout(() => setFeedbackNotice(''), 4000);
    } catch (err) {
      setAssignError(err.response?.data?.message || 'Failed to assign technician');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsSubmitting(true);
    try {
      await servicesAPI.delete(id);
      if (service?.vehicle?.id) {
        navigate(`/dashboard/vehicles/${service.vehicle.id}`);
      } else {
        navigate('/dashboard/services');
      }
    } catch (err) {
      setEditError(err.response?.data?.error || 'Failed to delete service');
      setShowDeleteConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PK', {
      style: 'currency',
      currency: 'PKR',
      maximumFractionDigits: 0
    }).format(amount || 0);
  };

  if (loading && !service) return <Loader fullScreen />;
  if (!service) {
    return (
      <div className="max-w-4xl mx-auto py-12 text-center">
        <p className="text-slate-600 font-medium">Service record not found.</p>
        <Link to="/dashboard/services" className="text-blue-600 hover:underline mt-2 inline-block text-sm">
          Return to services
        </Link>
      </div>
    );
  }

  const assignedMembers = Array.isArray(service.assigned_members) ? service.assigned_members : [];
  const primaryVehicle = service.vehicle || {};
  const vehicleTitle = primaryVehicle.make ? `${primaryVehicle.make} ${primaryVehicle.model}` : 'Vehicle';

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 animate-fade-up">

      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (primaryVehicle.id) {
                  navigate(`/dashboard/vehicles/${primaryVehicle.id}`);
                } else {
                  navigate('/dashboard/services');
                }
              }}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
              title="Back"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Wrench className="w-6 h-6" />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-black text-slate-900 tracking-tight">
                  {service.service_type ? service.service_type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Service Record'}
                </h1>
                <span className="text-xs font-semibold text-emerald-600">
                  · Verified Record
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Vehicle: {primaryVehicle.id ? (
                  <Link to={`/dashboard/vehicles/${primaryVehicle.id}`} className="font-bold text-blue-600 hover:underline">
                    {vehicleTitle}
                  </Link>
                ) : (
                  <span className="font-bold text-slate-700">{vehicleTitle}</span>
                )}
                {primaryVehicle.license_plate && ` (${primaryVehicle.license_plate})`}
                {' · '}
                Date: {new Date(service.service_date || service.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {canEditDelete() && (
              <>
                <button
                  type="button"
                  onClick={() => setShowAssignModal(true)}
                  className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Assign Staff</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditModal(true)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition-colors cursor-pointer"
                  title="Delete Record"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {feedbackNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-800 text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Cost</span>
            <FileText className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums font-mono">
            {formatCurrency(service.cost)}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Paid service charges</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Odometer</span>
            <Gauge className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums font-mono">
            {service.mileage ? Number(service.mileage).toLocaleString() : '—'} <span className="text-xs text-slate-500 font-sans">km</span>
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Logged mileage at service</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Service Date</span>
            <Calendar className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums">
            {new Date(service.service_date || service.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">{new Date(service.service_date || service.created_at).getFullYear()} · Certified entry</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Lead Technician</span>
            <UserCheck className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-sm font-black text-slate-900 truncate mt-1">
            {assignedMembers.length
              ? assignedMembers.map(m => m.member_name || 'Staff').join(', ')
              : (service.technician_name || 'Assigned Staff')}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Certified workshop personnel</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <div className="lg:col-span-2 space-y-6">

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                Work Log & Description
              </h3>
              <span className="text-[10px] font-bold text-slate-400 uppercase font-mono">RECORD-INFO</span>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              {service.description || service.notes || 'Routine maintenance and diagnostic inspection conducted.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-semibold">Parts Replaced</span>
                <span className="font-bold text-slate-800">{service.parts_replaced || 'No parts listed'}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-semibold">Service Category</span>
                <span className="font-bold text-slate-800 capitalize">{service.service_type || 'General'}</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                Executing Service Center
              </h3>
              <span className="text-xs font-semibold text-blue-600">
                · Verified Workshop
              </span>
            </div>

            <div>
              <h4 className="text-sm font-black text-slate-900">
                {service.service_center_name || 'Verified Partner Workshop'}
              </h4>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{service.branch_city ? `${service.branch_city}, Pakistan` : (service.service_center_city || 'Pakistan')}</span>
              </p>
            </div>
          </div>

        </div>

        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Car className="w-4 h-4 text-blue-600" />
                Vehicle Specifications
              </h3>
              {primaryVehicle.id && (
                <Link
                  to={`/dashboard/vehicles/${primaryVehicle.id}`}
                  className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-0.5"
                >
                  <span>View Book</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Make & Model</span>
                <span className="font-bold text-slate-800">{vehicleTitle}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Model Year</span>
                <span className="font-bold text-slate-800">{primaryVehicle.year || '—'}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">License Plate</span>
                <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-slate-800">
                  {primaryVehicle.license_plate || 'Unassigned'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">VIN Number</span>
                <span className="font-mono text-[11px] text-slate-600 truncate max-w-[120px] select-all">
                  {primaryVehicle.vin || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-500">Fuel Type</span>
                <span className="font-semibold text-slate-800">{primaryVehicle.engine_type || 'Gasoline'}</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {showEditModal && (
        <Modal
          isOpen={showEditModal}
          onClose={() => !isSubmitting && setShowEditModal(false)}
          title="Edit Service Record"
          size="md"
        >
          <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
            {editError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">
                {editError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Service Type</label>
                <input
                  type="text"
                  name="service_type"
                  value={editFormData.service_type}
                  onChange={handleEditChange}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Technician Name</label>
                <input
                  type="text"
                  name="technician_name"
                  value={editFormData.technician_name}
                  onChange={handleEditChange}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  placeholder="e.g. Asim Raza"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cost (PKR)</label>
                <input
                  type="number"
                  name="cost"
                  value={editFormData.cost}
                  onChange={handleEditChange}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  min="0"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Mileage at Service (km)</label>
                <input
                  type="number"
                  name="mileage"
                  value={editFormData.mileage}
                  onChange={handleEditChange}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  min="0"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Parts Replaced</label>
              <input
                type="text"
                name="parts_replaced"
                value={editFormData.parts_replaced}
                onChange={handleEditChange}
                placeholder="e.g. Oil filter, Synthetic 5W-30 Oil, Spark plugs"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Description & Notes</label>
              <textarea
                rows={3}
                name="description"
                value={editFormData.description}
                onChange={handleEditChange}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                disabled={isSubmitting}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-2xs cursor-pointer"
              >
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showAssignModal && (
        <Modal
          isOpen={showAssignModal}
          onClose={() => !isSubmitting && setShowAssignModal(false)}
          title="Assign Workshop Technician"
          size="sm"
        >
          <form onSubmit={handleSaveAssignment} className="space-y-4 text-xs">
            {assignError && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">
                {assignError}
              </div>
            )}

            <p className="text-slate-500">
              Assign the certified technician or staff member responsible for performing this service work.
            </p>

            {workshopMembers.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setAssignMode(prev => prev === 'select' ? 'manual' : 'select');
                    setAssignMemberId('');
                    setAssignTechnicianName('');
                  }}
                  className="text-xs text-blue-600 hover:underline font-semibold cursor-pointer"
                >
                  {assignMode === 'select' ? 'Enter Name Manually' : 'Pick from Workshop Staff'}
                </button>
              </div>
            )}

            {assignMode === 'select' && workshopMembers.length > 0 ? (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Workshop Member</label>
                <select
                  value={assignMemberId}
                  onChange={(e) => {
                    const mId = e.target.value;
                    setAssignMemberId(mId);
                    const found = workshopMembers.find(m => String(m.id) === String(mId));
                    if (found) {
                      const name = (found.first_name || found.last_name)
                        ? `${found.first_name || ''} ${found.last_name || ''}`.trim()
                        : (found.name || found.email || 'Technician');
                      setAssignTechnicianName(name);
                    } else {
                      setAssignTechnicianName('');
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                >
                  <option value="">-- Choose Workshop Member --</option>
                  {workshopMembers.map(m => {
                    const displayName = (m.first_name || m.last_name)
                      ? `${m.first_name || ''} ${m.last_name || ''}`.trim()
                      : (m.name || m.email || 'Technician');
                    return (
                      <option key={m.id} value={m.id}>
                        {displayName}
                      </option>
                    );
                  })}
                </select>
              </div>
            ) : (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Technician Name</label>
                <input
                  type="text"
                  value={assignTechnicianName}
                  onChange={(e) => {
                    setAssignTechnicianName(e.target.value);
                    setAssignMemberId('');
                  }}
                  placeholder="e.g. Asim Raza"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                disabled={isSubmitting}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-2xs cursor-pointer"
              >
                {isSubmitting ? 'Saving...' : 'Save Assignment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showDeleteConfirm && (
        <Modal
          isOpen={showDeleteConfirm}
          onClose={() => !isSubmitting && setShowDeleteConfirm(false)}
          title="Delete Service Record"
          size="sm"
        >
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              Are you sure you want to permanently delete this service record? This entry will be removed from the vehicle's maintenance ledger.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isSubmitting}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isSubmitting}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-2xs cursor-pointer"
              >
                {isSubmitting ? 'Deleting...' : 'Yes, Delete Record'}
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  );
}
