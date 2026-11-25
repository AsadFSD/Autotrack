import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { 
  FaFilter, 
  FaHistory, 
  FaChevronLeft, 
  FaChevronRight, 
  FaDatabase, 
  FaSyncAlt, 
  FaTimes, 
  FaEye,
  FaShieldAlt,
  FaSearch,
  FaUserShield,
  FaCalendarAlt,
  FaCode
} from 'react-icons/fa';
import { adminAPI } from '../adminAPI';
import {
  fetchAuditLogsStart,
  fetchAuditLogsSuccess,
  fetchAuditLogsFailure,
} from '../adminSlice';
import Loader from '../../../components/common/Loader';
import Button from '../../../components/common/Button';
import Modal from '../../../components/common/Modal';

const AuditLogsTab = () => {
  const dispatch = useDispatch();
  const { auditLogs, isLoading, error, totalLogs } = useSelector((state) => state.admin || {});
  
  const [filters, setFilters] = useState({
    userId: '',
    action: '',
    startDate: '',
    endDate: '',
  });
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState(null);
  const limit = 20;

  const logsList = Array.isArray(auditLogs) ? auditLogs : [];

  const fetchLogs = useCallback(async () => {
    dispatch(fetchAuditLogsStart());
    try {
      const params = { page, limit };
      if (filters.userId?.trim()) params.userId = filters.userId.trim();
      if (filters.action?.trim()) params.action = filters.action.trim();
      if (filters.startDate?.trim()) params.startDate = filters.startDate.trim();
      if (filters.endDate?.trim()) params.endDate = filters.endDate.trim();

      const data = await adminAPI.getAuditLogs(params);
      dispatch(fetchAuditLogsSuccess(data));
    } catch (err) {
      dispatch(fetchAuditLogsFailure(err.response?.data?.message || err.message || 'Failed to fetch audit logs'));
    }
  }, [dispatch, page, filters]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setPage(1);
  };

  const handleClearFilters = () => {
    setFilters({
      userId: '',
      action: '',
      startDate: '',
      endDate: '',
    });
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    filters.userId || filters.action || filters.startDate || filters.endDate
  );

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return { date: '—', time: '—' };
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return { date: String(timestamp), time: '' };
      const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const dateStr = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
      return { date: dateStr, time };
    } catch {
      return { date: String(timestamp), time: '' };
    }
  };

  const getActionBadge = (action = '') => {
    const act = String(action).toUpperCase();
    if (act.includes('CREATE') || act.includes('REGISTER') || act.includes('ADD')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (act.includes('DELETE') || act.includes('SUSPEND') || act.includes('REMOVE') || act.includes('CANCEL')) {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (act.includes('UPDATE') || act.includes('CHANGE') || act.includes('EDIT') || act.includes('MODIFY')) {
      return 'bg-blue-50 text-blue-700 border-blue-200';
    }
    if (act.includes('PAYMENT') || act.includes('PAID') || act.includes('CHARGE')) {
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }
    if (act.includes('DISPATCH') || act.includes('EMERGENCY')) {
      return 'bg-purple-50 text-purple-700 border-purple-200';
    }
    if (act.includes('VERIFY') || act.includes('APPROVE') || act.includes('REACTIVATE')) {
      return 'bg-teal-50 text-teal-700 border-teal-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
              <FaShieldAlt className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">System Audit Trail & Security Logs</h2>
              <p className="text-xs text-slate-500">Cryptographically verifiable immutable activity logs and role privilege history.</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-2">
            <span>Total Recorded Events:</span>
            <span className="text-blue-600 font-extrabold text-sm">{totalLogs || logsList.length || 0}</span>
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={isLoading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-2xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            title="Refresh Audit Logs"
          >
            <FaSyncAlt className={`w-3.5 h-3.5 text-blue-600 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <FaFilter className="text-blue-600" /> Filter Audit Log History
          </h3>
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="text-xs text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <FaTimes className="w-3 h-3" /> Clear Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1 flex items-center gap-1">
              <FaUserShield className="text-slate-400 text-xs" /> Actor (UUID / Name / Email)
            </label>
            <input
              type="text"
              name="userId"
              placeholder="Search user email or UUID..."
              value={filters.userId}
              onChange={handleFilterChange}
              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1 flex items-center gap-1">
              <FaSearch className="text-slate-400 text-xs" /> Action Filter
            </label>
            <select
              name="action"
              value={filters.action}
              onChange={handleFilterChange}
              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
            >
              <option value="">All Action Types</option>
              <option value="CREATE">CREATE / ADD</option>
              <option value="UPDATE">UPDATE / EDIT</option>
              <option value="DELETE">DELETE / REMOVE</option>
              <option value="TRANSFER">TRANSFER_OWNERSHIP</option>
              <option value="PAYMENT">PAYMENT_PROCESSED</option>
              <option value="DISPATCH">EMERGENCY_DISPATCH</option>
              <option value="SUSPEND">SUSPEND_SERVICE_CENTER</option>
              <option value="REACTIVATE">REACTIVATE_SERVICE_CENTER</option>
              <option value="LOGIN">AUTHENTICATION</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1 flex items-center gap-1">
              <FaCalendarAlt className="text-slate-400 text-xs" /> From Date
            </label>
            <input
              type="date"
              name="startDate"
              value={filters.startDate}
              onChange={handleFilterChange}
              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1 flex items-center gap-1">
              <FaCalendarAlt className="text-slate-400 text-xs" /> To Date
            </label>
            <input
              type="date"
              name="endDate"
              value={filters.endDate}
              onChange={handleFilterChange}
              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold border border-rose-200 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={fetchLogs} className="underline text-rose-900 font-bold ml-3 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        {isLoading && logsList.length === 0 ? (
          <div className="p-16 text-center">
            <Loader />
            <p className="text-xs text-slate-500 mt-2">Querying immutable audit logs...</p>
          </div>
        ) : logsList.length === 0 ? (
          <div className="p-14 text-center text-slate-400">
            <FaDatabase className="w-10 h-10 mx-auto mb-2 opacity-30 text-slate-400" />
            <p className="text-sm font-bold text-slate-700">No audit records found.</p>
            <p className="text-xs text-slate-400 mt-1">
              {hasActiveFilters 
                ? 'Try clearing or broadening your search filter parameters.' 
                : 'System audit logs will automatically record security and operational events as actions occur.'}
            </p>
            {hasActiveFilters && (
              <button
                onClick={handleClearFilters}
                className="mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-blue-50 text-blue-600 hover:bg-blue-100 transition-all cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Timestamp</th>
                  <th className="p-3.5">Actor</th>
                  <th className="p-3.5">Action</th>
                  <th className="p-3.5">Target Resource</th>
                  <th className="p-3.5">Resource ID</th>
                  <th className="p-3.5">Details</th>
                  <th className="p-3.5">IP Address</th>
                  <th className="p-3.5 text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {logsList.map((log, index) => {
                  const { date, time } = formatTimestamp(log.created_at);
                  const act = String(log.action || 'SYSTEM').toUpperCase();
                  const badgeClass = getActionBadge(act);
                  const actorName = log.user_name || log.actor_email || (log.actor_id ? `${String(log.actor_id).substring(0, 8)}...` : 'System Engine');
                  const resourceType = log.resource_type || log.entity_type || 'System';
                  const resourceId = log.resource_id || log.entity_id;

                  return (
                    <tr key={log.id || `audit-log-${index}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5 whitespace-nowrap">
                        <span className="font-bold text-slate-900 block">{date}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{time}</span>
                      </td>

                      <td className="p-3.5">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-800 text-xs">
                            {actorName}
                          </span>
                          {log.actor_email && log.actor_email !== 'system' && (
                            <span className="text-[10px] text-slate-400 font-mono">{log.actor_email}</span>
                          )}
                        </div>
                      </td>

                      <td className="p-3.5">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border uppercase tracking-wider ${badgeClass}`}>
                          {act}
                        </span>
                      </td>

                      <td className="p-3.5 font-semibold text-slate-700 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-mono font-medium">
                          {resourceType}
                        </span>
                      </td>

                      <td className="p-3.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {resourceId ? (
                          <span title={resourceId} className="hover:text-blue-600 transition-colors">
                            {String(resourceId).substring(0, 10)}...
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>

                      <td className="p-3.5 max-w-[240px] truncate text-slate-600 text-[11px]">
                        {typeof log.details === 'object' && log.details !== null
                          ? JSON.stringify(log.details)
                          : log.details || (log.new_values ? JSON.stringify(log.new_values) : '—')}
                      </td>

                      <td className="p-3.5 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                        {log.ip_address || '127.0.0.1'}
                      </td>

                      <td className="p-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="p-1.5 rounded-lg bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-600 border border-slate-200 transition-all cursor-pointer"
                          title="View Full Audit Payload"
                        >
                          <FaEye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalLogs > limit && (
        <div className="flex items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-500 font-medium">
            Showing <span className="font-bold text-slate-700">{(page - 1) * limit + 1}</span> to{' '}
            <span className="font-bold text-slate-700">{Math.min(page * limit, totalLogs)}</span> of{' '}
            <span className="font-bold text-slate-700">{totalLogs}</span> entries
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="flex items-center gap-1 text-xs"
            >
              <FaChevronLeft className="w-3 h-3" /> <span>Previous</span>
            </Button>
            <div className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700">
              Page <span className="text-blue-600">{page}</span> of {Math.ceil(totalLogs / limit)}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={page * limit >= totalLogs}
              className="flex items-center gap-1 text-xs"
            >
              <span>Next</span> <FaChevronRight className="w-3 h-3" />
            </Button>
          </div>
        </div>
      )}

      {selectedLog && (
        <Modal
          isOpen={Boolean(selectedLog)}
          onClose={() => setSelectedLog(null)}
          title="Audit Log Entry Inspector"
        >
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Log ID</span>
                <span className="font-mono text-slate-800 break-all">{selectedLog.id}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Timestamp</span>
                <span className="font-bold text-slate-800">
                  {new Date(selectedLog.created_at).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Action</span>
                <span className="font-bold text-blue-600">{selectedLog.action}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Actor</span>
                <span className="font-semibold text-slate-800">
                  {selectedLog.user_name || selectedLog.actor_email || selectedLog.actor_id || 'System'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Target Entity</span>
                <span className="font-mono text-slate-800">
                  {selectedLog.resource_type || selectedLog.entity_type || '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Resource ID</span>
                <span className="font-mono text-slate-800 break-all">
                  {selectedLog.resource_id || selectedLog.entity_id || '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">IP Address</span>
                <span className="font-mono text-slate-800">{selectedLog.ip_address || '—'}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase block">User Agent</span>
                <span className="font-mono text-slate-600 truncate block" title={selectedLog.user_agent}>
                  {selectedLog.user_agent || '—'}
                </span>
              </div>
            </div>

            {selectedLog.details && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Details & Remarks</span>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 font-medium">
                  {typeof selectedLog.details === 'object' ? JSON.stringify(selectedLog.details, null, 2) : selectedLog.details}
                </div>
              </div>
            )}

            {selectedLog.new_values && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                  <FaCode className="text-blue-600" /> New State Values
                </span>
                <pre className="p-3.5 bg-slate-900 text-emerald-400 rounded-xl text-[11px] font-mono overflow-x-auto border border-slate-800">
                  {JSON.stringify(selectedLog.new_values, null, 2)}
                </pre>
              </div>
            )}

            {selectedLog.old_values && (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                  <FaCode className="text-amber-600" /> Previous State Values
                </span>
                <pre className="p-3.5 bg-slate-900 text-amber-300 rounded-xl text-[11px] font-mono overflow-x-auto border border-slate-800">
                  {JSON.stringify(selectedLog.old_values, null, 2)}
                </pre>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="secondary" size="sm" onClick={() => setSelectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default AuditLogsTab;
