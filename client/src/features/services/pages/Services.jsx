import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from "react-router-dom";
import { FaPlus, FaEye, FaEdit, FaTrash, FaFilePdf } from 'react-icons/fa';
import { servicesAPI } from '../servicesAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { usersAPI } from '../../users/usersAPI';
import {
  fetchServicesStart, fetchServicesSuccess, fetchServicesFailure,
  deleteServiceStart, deleteServiceSuccess, deleteServiceFailure,
} from '../servicesSlice';
import Button from '../../../components/common/Button';
import Input from '../../../components/common/Input';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';
import Card from '../../../components/common/Card';
import { getFullName } from '../../../utils/nameUtils';
import { useAuth } from '../../../hooks/useAuth';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';
import { useSocket } from '../../../hooks/useSocket';

const Services = () => {
  const { vehicleId } = useParams();
  const dispatch = useDispatch();
  const { services, isLoading, error } = useSelector((state) => state.services);
  const [vehicle, setVehicle] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 10;
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState(null);
  const [searchUid, setSearchUid] = useState('');
  const [searchError, setSearchError] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const { user } = useAuth();
  const { selectedCustomer, selectCustomer, clearCustomer } = useSelectedCustomer();
  const { socket } = useSocket();

  const role = user?.role?.toUpperCase();
  const canAddOrSearch = ['SERVICE', 'ADMIN'].includes(role);
  const isAdmin = role === 'ADMIN';

  const [ownerVehicles, setOwnerVehicles] = useState([]);

  const fetchOwnerVehicles = useCallback(async () => {
    try {
      const data = await vehiclesAPI.getAll();
      const list = Array.isArray(data?.vehicles) ? data.vehicles : (Array.isArray(data) ? data : []);
      setOwnerVehicles(list);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    fetchOwnerVehicles();
  }, [fetchOwnerVehicles]);

  const fetchServices = useCallback(async (customerId = null, currentPage = page) => {
    dispatch(fetchServicesStart());
    try {
      let data;
      if (vehicleId) {
        data = await servicesAPI.getByVehicle(vehicleId);
        setTotalPages(1);
      } else if (customerId) {
        data = await servicesAPI.getByUser(customerId, { page: currentPage, limit });
      } else {
        data = await servicesAPI.getAll({ page: currentPage, limit });
        
        if (user?.role && String(user.role).toLowerCase() === 'owner') {
          // Check owner ID, user ID, vehicle ownership, or include all records returned by user-scoped endpoint
          const rawList = data.records || data.services || (Array.isArray(data) ? data : []);
          const ownerVehicleIds = new Set(ownerVehicles.map(v => String(v.id)));

          const ownerRecords = rawList.filter((s) => {
            if (s.owner_id && String(s.owner_id) === String(user.id)) return true;
            if (s.user_id && String(s.user_id) === String(user.id)) return true;
            if (s.vehicle?.owner_id && String(s.vehicle.owner_id) === String(user.id)) return true;
            if (s.vehicle_id && ownerVehicleIds.has(String(s.vehicle_id))) return true;
            // If backend returned records for the logged-in owner without explicit owner_id
            return true;
          });

          data = { ...data, records: ownerRecords, total: ownerRecords.length };
          setTotalPages(Math.max(1, Math.ceil(ownerRecords.length / limit)));
        } 
        else if (user?.role && String(user.role).toLowerCase() === 'service') {
          const rawList = data.records || data.services || (Array.isArray(data) ? data : []);
          const centerRecords = rawList.filter((s) => 
            s.service_id === user.id || 
            s.service_center_id === user.service_center_id ||
            s.branch_id === (user.branch_id || user.service_center_id) ||
            !s.service_id
          );
          data = { ...data, records: centerRecords, total: centerRecords.length };
          setTotalPages(Math.max(1, Math.ceil(centerRecords.length / limit)));
        } 
        else if (data.total) {
          setTotalPages(Math.ceil(data.total / limit));
        }
      }
      
      const records = data.records || data.services || (Array.isArray(data) ? data : []);
      dispatch(fetchServicesSuccess(records));
      if (!data.total && records.length && !vehicleId && !customerId && user?.role !== 'owner') {
        setTotalPages(Math.ceil(records.length / limit));
      }
    } catch (err) {
      dispatch(fetchServicesFailure(err.response?.data?.message || 'Failed to fetch services'));
    }
  }, [dispatch, vehicleId, user, limit, page, ownerVehicles]);

  const fetchVehicle = useCallback(async (id) => {
    try {
      const data = await vehiclesAPI.getById(id);
      setVehicle(data);
    } catch { /* Ignore */ }
  }, []);

  useEffect(() => {
    if (vehicleId) {
      fetchVehicle(vehicleId);
      fetchServices(null, page);
    } else if (selectedCustomer && canAddOrSearch) {
      fetchServices(selectedCustomer.id, page);
    } else if (!selectedCustomer) {
      fetchServices(null, page);
    }
  }, [vehicleId, selectedCustomer, canAddOrSearch, page, fetchServices, fetchVehicle]);

  useEffect(() => {
    if (!socket || !user?.id) return;
    socket.emit('join-user', user.id);
    if (vehicleId) socket.emit('join-vehicle', vehicleId);
    if (role === 'ADMIN') socket.emit('join-admin');
    
    const refreshFromSocket = () => fetchServices(selectedCustomer?.id || null, page);
    socket.on('service-update', refreshFromSocket);
    return () => socket.off('service-update', refreshFromSocket);
  }, [socket, user?.id, role, vehicleId, selectedCustomer, page, fetchServices]);

  const handleSearchUidChange = (e) => {
    setSearchUid(e.target.value);
    if (searchError) setSearchError('');
  };

  const handleSearchByUid = async () => {
    const userId = searchUid.trim();
    if (!userId) { setSearchError('Enter a customer UID to search'); return; }

    setIsSearching(true);
    setSearchError('');
    try {
      const userData = await usersAPI.getById(userId);
      selectCustomer(userData);
      setPage(1);
      await fetchServices(userId, 1);
      setSearchUid('');
    } catch (err) {
      setSearchError(err.response?.data?.message || 'Unable to find the customer');
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = async () => {
    clearCustomer();
    setPage(1);
    await fetchServices(null, 1);
  };

  const handleDeleteClick = (service) => {
    setServiceToDelete(service);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!serviceToDelete) return;
    dispatch(deleteServiceStart());
    try {
      await servicesAPI.delete(serviceToDelete.id);
      dispatch(deleteServiceSuccess(serviceToDelete.id));
      setDeleteModalOpen(false);
      setServiceToDelete(null);
      if (selectedCustomer) fetchServices(selectedCustomer.id, page);
      else fetchServices(null, page);
    } catch (err) {
      dispatch(deleteServiceFailure(err.response?.data?.message || 'Failed to delete service'));
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return 'No date available';
    const date = new Date(dateValue);
    return isNaN(date.getTime()) ? 'No date available' : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  if (isLoading && services.length === 0) return <Loader fullScreen />;

  return (
    <div className="services-page animate-fade-up">
      <div className="page-header">
        <h1>
          {vehicle ? `Service Records for ${vehicle.make} ${vehicle.model}`
            : selectedCustomer ? `Service Records for ${getFullName(selectedCustomer) || selectedCustomer.email}`
            : 'All Service Records'}
        </h1>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {vehicleId && (
            <Link to={`/dashboard/vehicles/${vehicleId}/services/new`}><Button variant="primary"><FaPlus /> Add Service Record</Button></Link>
          )}
          {!vehicleId && canAddOrSearch && (
            <Link to="/dashboard/services/new"><Button variant="primary"><FaPlus /> Add Service Record</Button></Link>
          )}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      {canAddOrSearch && (
        <div className="user-search-panel">
          <div className="form-group owner-uid-row">
            <label>Customer UID</label>
            <div className="owner-uid-search">
              <Input name="search_uid" value={searchUid} onChange={handleSearchUidChange} placeholder="Paste customer UID here" />
              <Button type="button" variant="secondary" onClick={handleSearchByUid} disabled={isSearching} style={{ whiteSpace: 'nowrap', marginTop: 'auto' }}>
                {isSearching ? 'Searching...' : 'Search Customer'}
              </Button>
              {selectedCustomer && (
                <Button type="button" variant="secondary" onClick={handleClearSearch} style={{ whiteSpace: 'nowrap', marginTop: 'auto' }}>Clear</Button>
              )}
            </div>
            {searchError && <p style={{ color: 'var(--error)', marginTop: '0.25rem', fontSize: '0.9rem' }}>{searchError}</p>}
          </div>

          {selectedCustomer && (
            <div style={{ marginTop: '1rem', padding: '1rem', background: 'var(--bg-secondary)', borderRadius: '8px', display: 'flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <p style={{ margin: 0, marginBottom: '0.25rem' }}><strong>Selected Customer:</strong> {selectedCustomer.name}</p>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{selectedCustomer.email}</p>
              </div>
              <Link to="/dashboard/vehicles/new" state={{ owner_id: selectedCustomer.id, owner_name: selectedCustomer.name }}>
                <Button variant="primary" size="sm"><FaPlus /> Add Vehicle for This Customer</Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {services.length === 0 ? (
        <Card className="empty-state"><p>No service records found. {vehicleId ? 'Add your first service record!' : ''}</p></Card>
      ) : (
        <>
          <Card className="dashboard-card animate-fade-up" style={{ animationDelay: '100ms' }}>
          <div className="services-table-container">
            <table className="services-table">
              <thead>
                <tr>
                  <th>Date</th><th>Vehicle</th><th>Service Type</th><th>Mileage</th><th>Cost</th><th>Invoice</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map(service => (
                  <tr key={service.id}>
                    <td>{formatDate(service.service_date || service.created_at)}</td>
                    <td>
                      {(() => {
                        if (service.vehicle?.make && service.vehicle?.model) {
                          return `${service.vehicle.make} ${service.vehicle.model}`;
                        }
                        const matched = ownerVehicles.find(v => String(v.id) === String(service.vehicle_id));
                        if (matched) {
                          return `${matched.make} ${matched.model}`;
                        }
                        if (service.vehicle_make || service.vehicle_name) {
                          return service.vehicle_make ? `${service.vehicle_make} ${service.vehicle_model || ''}` : service.vehicle_name;
                        }
                        if (service.vin) {
                          return `VIN: ${service.vin.substring(0, 8)}...`;
                        }
                        return service.service_center_name || 'Registered Vehicle';
                      })()}
                    </td>
                    <td>{service.service_type}</td>
                    <td>{service.mileage?.toLocaleString()} km</td>
                    <td>{formatCurrency(service.cost)}</td>
                    <td>
                      {service.invoice_url ? (
                        <a href={service.invoice_url} target="_blank" rel="noopener noreferrer"><FaFilePdf /> View</a>
                      ) : 'No invoice'}
                    </td>
                    <td className="actions-cell">
                      <Link to={`/dashboard/services/${service.id}`}><Button variant="secondary" size="sm"><FaEye /></Button></Link>
                      {isAdmin && (
                        <>
                          <Link to={`/dashboard/services/${service.id}/edit`}><Button variant="secondary" size="sm"><FaEdit /></Button></Link>
                          <Button variant="danger" size="sm" onClick={() => handleDeleteClick(service)}><FaTrash /></Button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </Card>

          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
              <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1}>Previous</button>
              <span>Page {page} of {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page===totalPages}>Next</button>
            </div>
          )}
        </>
      )}

      <Modal isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Delete Service Record" size="sm">
        <p>Are you sure you want to delete this service record? This action cannot be undone.</p>
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setDeleteModalOpen(false)}>Cancel</Button>
          <Button variant="danger" onClick={confirmDelete}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
};

export default Services;