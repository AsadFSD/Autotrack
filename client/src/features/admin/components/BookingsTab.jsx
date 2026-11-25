import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { 
  FaCalendarAlt, 
  FaSearch, 
  FaFilter, 
  FaCar, 
  FaBuilding, 
  FaUser, 
  FaClock, 
  FaCheckCircle, 
  FaExclamationCircle, 
  FaTimesCircle,
  FaWrench,
  FaSyncAlt
} from 'react-icons/fa';
import { maintenanceAPI } from '../../maintenance/maintenanceAPI';
import Loader from '../../../components/common/Loader';
import { formatCurrency } from '../../../utils/formatters';

const BookingsTab = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedBooking, setSelectedBooking] = useState(null);

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true);
      const data = await maintenanceAPI.getAll({ limit: 100 });
      const list = Array.isArray(data) ? data : (data?.schedules || data?.records || []);
      setBookings(list);
    } catch (err) {
      console.error('Error loading admin bookings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      const statusMatch = statusFilter === 'all' || 
        String(b.status || '').toLowerCase() === statusFilter.toLowerCase();
      
      const q = searchQuery.toLowerCase().trim();
      if (!q) return statusMatch;

      const vehicleMatch = 
        String(b.vehicle_make || '').toLowerCase().includes(q) ||
        String(b.vehicle_model || '').toLowerCase().includes(q) ||
        String(b.license_plate || '').toLowerCase().includes(q) ||
        String(b.vin || '').toLowerCase().includes(q);

      const customerMatch = 
        String(b.owner_name || '').toLowerCase().includes(q) ||
        String(b.owner_email || '').toLowerCase().includes(q) ||
        String(b.owner_username || '').toLowerCase().includes(q);

      const branchMatch = 
        String(b.service_center_name || '').toLowerCase().includes(q) ||
        String(b.branch_name || '').toLowerCase().includes(q);

      const typeMatch = String(b.service_type || b.description || '').toLowerCase().includes(q);

      return statusMatch && (vehicleMatch || customerMatch || branchMatch || typeMatch);
    });
  }, [bookings, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = bookings.length;
    const pending = bookings.filter((b) => ['scheduled', 'pending', 'requested'].includes(String(b.status || '').toLowerCase())).length;
    const confirmed = bookings.filter((b) => ['confirmed', 'in_progress'].includes(String(b.status || '').toLowerCase())).length;
    const completed = bookings.filter((b) => ['completed'].includes(String(b.status || '').toLowerCase())).length;
    return { total, pending, confirmed, completed };
  }, [bookings]);

  if (loading && bookings.length === 0) return <Loader />;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
              System Bookings
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-2 flex items-center gap-2">
            <FaCalendarAlt className="text-blue-600" />
            <span>Workshop Bookings & Appointments</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Global monitoring of maintenance reservations, workshop time slots, and service completions across all network branches.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchBookings}
          className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all self-start sm:self-center cursor-pointer"
        >
          <FaSyncAlt className={loading ? 'animate-spin' : ''} />
          <span>Refresh Bookings</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Bookings</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
        </div>
        <div className="bg-white border border-amber-200 bg-amber-50/40 rounded-2xl p-4 shadow-2xs">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">Scheduled / Pending</span>
          <p className="text-2xl font-black text-amber-900 mt-1">{stats.pending}</p>
        </div>
        <div className="bg-white border border-blue-200 bg-blue-50/40 rounded-2xl p-4 shadow-2xs">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-700">Confirmed / In Progress</span>
          <p className="text-2xl font-black text-blue-900 mt-1">{stats.confirmed}</p>
        </div>
        <div className="bg-white border border-emerald-200 bg-emerald-50/40 rounded-2xl p-4 shadow-2xs">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">Completed</span>
          <p className="text-2xl font-black text-emerald-900 mt-1">{stats.completed}</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bookings by customer, vehicle license/VIN, branch, or service..."
            className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All Bookings' },
            { id: 'scheduled', label: 'Scheduled' },
            { id: 'confirmed', label: 'Confirmed' },
            { id: 'completed', label: 'Completed' },
            { id: 'cancelled', label: 'Cancelled' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                statusFilter === item.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        {filteredBookings.length === 0 ? (
          <div className="p-12 text-center">
            <FaCalendarAlt className="mx-auto text-3xl text-slate-300 mb-3" />
            <h3 className="text-sm font-bold text-slate-800">No bookings match your criteria</h3>
            <p className="text-xs text-slate-500 mt-1">Try clearing filters or search query to see all workshop reservations.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Schedule / Booking</th>
                  <th className="px-4 py-3.5">Customer & Contact</th>
                  <th className="px-4 py-3.5">Vehicle</th>
                  <th className="px-4 py-3.5">Branch / Workshop</th>
                  <th className="px-4 py-3.5">Service Details</th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredBookings.map((b) => {
                  const status = String(b.status || 'scheduled').toLowerCase();
                  const badgeClasses = 
                    status === 'completed' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                    status === 'confirmed' || status === 'in_progress' ? 'bg-blue-100 text-blue-800 border-blue-200' :
                    status === 'cancelled' ? 'bg-rose-100 text-rose-800 border-rose-200' :
                    'bg-amber-100 text-amber-800 border-amber-200';

                  return (
                    <tr key={b.id || Math.random()} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-black">
                            <FaClock className="text-xs" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">
                              {b.due_date || b.scheduled_date || b.date ? new Date(b.due_date || b.scheduled_date || b.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Flexible / Pending'}
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              ID: {String(b.id || '').substring(0, 8)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <FaUser className="text-slate-400 text-xs shrink-0" />
                          <div>
                            <p className="font-bold text-slate-900">
                              {b.owner_name || b.user_name || b.first_name ? `${b.first_name || ''} ${b.last_name || ''}`.trim() || b.owner_name : 'Customer'}
                            </p>
                            <p className="text-[11px] text-blue-600 font-mono">
                              @{b.owner_username || b.username || 'client'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <FaCar className="text-slate-400 text-xs shrink-0" />
                          <div>
                            <p className="font-bold text-slate-900">
                              {b.vehicle_make || ''} {b.vehicle_model || 'Vehicle'}
                            </p>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold border border-slate-200">
                              {b.license_plate || b.plate || b.vin || 'VIN on file'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <FaBuilding className="text-slate-400 text-xs shrink-0" />
                          <div>
                            <p className="font-bold text-slate-900">
                              {b.service_center_name || b.center_name || b.branch_name || 'Central Auto Workshop'}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {b.city || 'Verified Branch'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5">
                          <FaWrench className="text-slate-400 text-xs" />
                          <span className="font-semibold text-slate-800 capitalize">
                            {String(b.service_type || b.description || 'General Inspection').replace(/_/g, ' ')}
                          </span>
                        </div>
                        {b.estimated_cost && (
                          <p className="text-[11px] text-emerald-700 font-bold mt-0.5">
                            Est: {formatCurrency(b.estimated_cost)}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${badgeClasses}`}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default BookingsTab;
