import React, { lazy, Suspense, useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FaUsers, FaChartBar, FaHistory, FaBuilding, FaShieldAlt, FaBolt, FaCalendarAlt } from 'react-icons/fa';
import { useSearchParams } from 'react-router-dom';
import { adminAPI } from '../adminAPI';
import {
  fetchStatsStart,
  fetchStatsSuccess,
  fetchStatsFailure,
} from '../adminSlice';
import Loader from '../../../components/common/Loader';

const UsersTab = lazy(() => import('../components/UsersTab'));
const StatsTab = lazy(() => import('../components/StatsTab'));
const AuditLogsTab = lazy(() => import('../components/AuditLogsTab'));
const ServiceCentersTab = lazy(() => import('../components/ServiceCentersTab'));
const GovernanceTab = lazy(() => import('../components/GovernanceTab'));
const BookingsTab = lazy(() => import('../components/BookingsTab'));

const formatCurrency = (value) => {
  const num = Number(value || 0);
  return `PKR ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
};

const Admin = () => {
  const dispatch = useDispatch();
  const { stats, isLoading } = useSelector((state) => state.admin);
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'stats');
  const [operations, setOperations] = useState(null);

  const fetchStats = useCallback(async () => {
    dispatch(fetchStatsStart());
    try {
      const [statsData, overview] = await Promise.all([
        adminAPI.getDashboardStats(),
        adminAPI.getOperationsOverview(),
      ]);
      dispatch(fetchStatsSuccess(statsData));
      setOperations(overview);
    } catch (err) {
      dispatch(fetchStatsFailure(err.response?.data?.message || 'Failed to fetch stats'));
    }
  }, [dispatch]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    const requestedTab = searchParams.get('tab');
    if (requestedTab && ['stats', 'users', 'audit', 'serviceCenters', 'governance', 'bookings'].includes(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [searchParams]);

  const tabs = [
    { id: 'stats', label: 'Dashboard', icon: <FaChartBar /> },
    { id: 'users', label: 'Users', icon: <FaUsers /> },
    { id: 'serviceCenters', label: 'Workshops & Branches', icon: <FaBuilding /> },
    { id: 'bookings', label: 'Bookings', icon: <FaCalendarAlt /> },
    { id: 'governance', label: 'Governance', icon: <FaShieldAlt /> },
    { id: 'audit', label: 'Audit Logs', icon: <FaHistory /> },
  ];

  const summaryCards = [
    { label: 'Active users', value: stats?.totalUsers ?? '—', accent: 'accent' },
    { label: 'Vehicles tracked', value: stats?.totalVehicles ?? '—', accent: 'success' },
    { label: 'Completed services', value: stats?.totalServices ?? '—', accent: 'warning' },
    { label: 'Revenue', value: formatCurrency(stats?.totalRevenue), accent: 'info' },
  ];

  const alertCount = (operations?.scheduling_conflicts || 0) + (operations?.suspicious_member_flags?.length || 0);

  if (isLoading && !stats) return <Loader fullScreen />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs">
        <div>
          <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">
            Operations & Control Center
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
            System Administration
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
            Real-time analytics, member governance, workshop network, and cryptographic audit trails.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold shadow-2xs">
            <FaBolt className="text-emerald-500 animate-pulse" />
            <span>Platform Online</span>
          </div>
          {alertCount > 0 && (
            <span className="px-3 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold">
              {alertCount} review items
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {summaryCards.map((item) => (
          <div 
            key={item.label} 
            className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {item.label}
            </span>
            <span className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
              {item.value}
            </span>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-2 shadow-2xs overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
              onClick={() => {
                setActiveTab(tab.id);
                setSearchParams({ tab: tab.id });
              }}
            >
              <span className="text-sm">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="tab-content transition-all">
        <Suspense fallback={<Loader />}>
          {activeTab === 'stats' && <StatsTab stats={stats} operations={operations} />}
          {activeTab === 'users' && <UsersTab />}
          {activeTab === 'serviceCenters' && <ServiceCentersTab />}
          {activeTab === 'bookings' && <BookingsTab />}
          {activeTab === 'governance' && <GovernanceTab />}
          {activeTab === 'audit' && <AuditLogsTab />}
        </Suspense>
      </div>
    </div>
  );
};

export default Admin;