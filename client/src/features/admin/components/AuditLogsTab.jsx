import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FaFilter, FaHistory, FaChevronLeft, FaChevronRight, FaDatabase } from 'react-icons/fa';
import { adminAPI } from '../adminAPI';
import {
  fetchAuditLogsStart,
  fetchAuditLogsSuccess,
  fetchAuditLogsFailure,
} from '../adminSlice';
import Loader from '../../../components/common/Loader';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';

const AuditLogsTab = () => {
  const dispatch = useDispatch();
  const { auditLogs, isLoading, error, totalLogs } = useSelector((state) => state.admin);
  const [filters, setFilters] = useState({
    userId: '',
    action: '',
    startDate: '',
    endDate: '',
  });
  const [page, setPage] = useState(1);
  const limit = 20;

  const fetchLogs = useCallback(async () => {
    dispatch(fetchAuditLogsStart());
    try {
      const params = { page, limit, ...filters };
      const data = await adminAPI.getAuditLogs(params);
      dispatch(fetchAuditLogsSuccess(data));
    } catch (err) {
      dispatch(fetchAuditLogsFailure(err.response?.data?.message || 'Failed to fetch audit logs'));
    }
  }, [dispatch, page, filters]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
    setPage(1);
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = date.toLocaleDateString('en-GB');
    return { date: dateStr, time };
  };

  const getActionColor = (action) => {
    switch (action?.toUpperCase()) {
      case 'CREATE':
        return '#10B981'; // Green
      case 'UPDATE':
        return '#3B82F6'; // Blue
      case 'DELETE':
        return '#EF4444'; // Red
      case 'READ':
        return '#6B7280'; // Gray
      default:
        return '#8B5CF6'; // Purple
    }
  };

  const logsArray = Array.isArray(auditLogs) ? auditLogs : (auditLogs?.data || auditLogs?.logs || []);

  if (isLoading && logsArray.length === 0) return <Loader />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Cryptographic System Audit Trail</h2>
          <p className="text-xs text-slate-500 mt-0.5">Immutable activity logs, role privilege escalations, and security event histories.</p>
        </div>
        <div className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-xl shadow-2xs text-xs font-bold text-slate-700">
          Total Logs: <span className="text-blue-600 font-extrabold">{totalLogs || 0}</span>
        </div>
      </div>

      {/* Filter Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
        <h3 className="text-xs font-bold text-slate-700 uppercase flex items-center gap-1.5">
          <FaFilter className="text-blue-600" /> Filter Audit Trail
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">User UUID</label>
            <input
              type="text"
              name="userId"
              placeholder="Search user ID..."
              value={filters.userId}
              onChange={handleFilterChange}
              className="input-field w-full text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Action Type</label>
            <select
              name="action"
              value={filters.action}
              onChange={handleFilterChange}
              className="input-field w-full text-xs"
            >
              <option value="">All Actions</option>
              <option value="CREATE">CREATE</option>
              <option value="UPDATE">UPDATE</option>
              <option value="DELETE">DELETE</option>
              <option value="READ">READ</option>
              <option value="LOGIN">LOGIN</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">From Date</label>
            <input
              type="date"
              name="startDate"
              value={filters.startDate}
              onChange={handleFilterChange}
              className="input-field w-full text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">To Date</label>
            <input
              type="date"
              name="endDate"
              value={filters.endDate}
              onChange={handleFilterChange}
              className="input-field w-full text-xs"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold border border-rose-200">
          {error}
        </div>
      )}

      {/* Logs Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        {auditLogs.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <FaDatabase className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm font-semibold text-slate-700">No audit records found.</p>
            <p className="text-xs text-slate-400 mt-1">Try broadening your date filter or action filter parameters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
                <tr>
                  <th className="p-3.5">Timestamp</th>
                  <th className="p-3.5">Actor</th>
                  <th className="p-3.5">Action</th>
                  <th className="p-3.5">Target Entity</th>
                  <th className="p-3.5">Entity ID</th>
                  <th className="p-3.5">Details</th>
                  <th className="p-3.5">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {logsArray.map((log) => {
                  const { date, time } = formatTimestamp(log.created_at);
                  const act = (log.action || '').toUpperCase();
                  const actBadge =
                    act === 'CREATE'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : act === 'DELETE'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : act === 'UPDATE'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';

                  return (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3.5">
                        <span className="font-bold text-slate-900 block">{date}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{time}</span>
                      </td>

                      <td className="p-3.5">
                        <span className="font-mono text-xs font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md">
                          {log.user_name || log.user_id?.substring(0, 10) || 'SYSTEM'}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${actBadge}`}>
                          {act}
                        </span>
                      </td>

                      <td className="p-3.5 font-semibold text-slate-700">{log.entity_type}</td>

                      <td className="p-3.5 font-mono text-[10px] text-slate-500">
                        {log.entity_id?.substring(0, 10)}...
                      </td>

                      <td className="p-3.5 max-w-[200px] truncate text-slate-600">
                        {log.details || '—'}
                      </td>

                      <td className="p-3.5 font-mono text-[10px] text-slate-400">
                        {log.ip_address || '127.0.0.1'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalLogs > limit && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPage((p) => p - 1)}
            disabled={page === 1}
            className="flex items-center gap-1"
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
            className="flex items-center gap-1"
          >
            <span>Next</span> <FaChevronRight className="w-3 h-3" />
          </Button>
        </div>
      )}
    </div>
  );
};

export default AuditLogsTab;
