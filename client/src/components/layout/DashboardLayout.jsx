import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import { CustomerProvider } from '../../contexts/CustomerContext';
import { useAuth } from '../../hooks/useAuth';
import { serviceCentersAPI } from '../../features/servicecenters/serviceCentersAPI';
import ServiceCenterLocationPopup from '../../features/servicecenters/components/ServiceCenterLocationPopup';

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();
  const [showPopup, setShowPopup] = useState(false);
  const [existingCenter, setExistingCenter] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => { 
    setSidebarOpen(false); 
  }, [location.pathname]);

  const loadServiceCenter = useCallback(() => {
    const isServiceRole = user && ['SERVICE_CENTER', 'SERVICE'].includes(String(user.role).toUpperCase());
    if (!isServiceRole) {
      setShowPopup(false);
      return;
    }

    serviceCentersAPI.getMine()
      .then(center => {
        setExistingCenter(center);
        const hasLocation = Number.isFinite(Number(center?.latitude)) && Number.isFinite(Number(center?.longitude));
        if (!center || !hasLocation) {
          setShowPopup(true);
        } else {
          setShowPopup(false);
        }
      })
      .catch(() => {
        setShowPopup(true);
      });
  }, [user]);

  useEffect(() => {
    loadServiceCenter();
  }, [loadServiceCenter]);

  return (
    <CustomerProvider>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        
        {/* Top Navigation */}
        <Navbar 
          onMenuToggle={() => setSidebarOpen(o => !o)} 
          menuOpen={sidebarOpen} 
        />

        {/* Body (Sidebar + Content Area) */}
        <div className="flex flex-1 relative min-h-[calc(100vh-4rem)]">
          
          {/* Sidebar */}
          <Sidebar 
            open={sidebarOpen} 
            onClose={() => setSidebarOpen(false)} 
          />

          {/* Main Content Area */}
          <main className="flex-1 min-w-0 bg-slate-50 overflow-y-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8" key={`${location.pathname}-${refreshKey}`}>
              <Outlet context={{ refreshServiceCenter: () => setRefreshKey(k => k + 1) }} />
            </div>
          </main>

        </div>

      </div>

      {showPopup && (
        <ServiceCenterLocationPopup
          onClose={() => setShowPopup(false)}
          onSaved={(center) => { 
            setExistingCenter(center); 
            setShowPopup(false);
            setRefreshKey(k => k + 1);
            loadServiceCenter();
          }}
          existingCenter={existingCenter}
        />
      )}
    </CustomerProvider>
  );
}
