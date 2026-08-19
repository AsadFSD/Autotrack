import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FaPlus, FaEdit, FaTrash, FaEye, FaChevronLeft, FaChevronRight, FaSearch, FaArrowRight } from 'react-icons/fa';
import { vehiclesAPI } from '../vehiclesAPI';
import { usersAPI } from '../../users/usersAPI';
import { useSocket } from '../../../hooks/useSocket';
import { useTheme } from '../../../hooks/useTheme';
import { getFullName } from '../../../utils/nameUtils';
import {
  fetchVehiclesStart, fetchVehiclesSuccess, fetchVehiclesFailure,
  deleteVehicleStart, deleteVehicleSuccess, deleteVehicleFailure,
} from '../vehiclesSlice';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';
import Card from '../../../components/common/Card';

const Vehicles = () => {
  const dispatch = useDispatch();
  const { vehicles, isLoading, error, totalCount, currentPage, totalPages, itemsPerPage } = useSelector((state) => state.vehicles);
  const { user } = useSelector((state) => state.auth);
  
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [vehicleToDelete, setVehicleToDelete] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchUid, setSearchUid] = useState('');
  const [searchedUser, setSearchedUser] = useState(null);
  const [searchError, setSearchError] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const [page, setPage] = useState(1);
  const [searchType, setSearchType] = useState('uid');
  const [searchVin, setSearchVin] = useState('');
  
  const { socket } = useSocket();
  useTheme();
  
  const limit = itemsPerPage || 10;
  const role = String(user?.role || '').toUpperCase();
  const canManageVehicles = ['ADMIN', 'SERVICE'].includes(role);
  const isOwner = role === 'OWNER';
  const isService = role === 'SERVICE';

  const emptyResult = useMemo(() => ({ vehicles: [], total: 0, page: 1, limit: 10, totalPages: 0 }), []);

  const fetchVehicles = useCallback(async (uid = null) => {
    dispatch(fetchVehiclesStart());
    try {
      let data;
      if (uid) {
        data = await vehiclesAPI.getAll({ page, limit, owner_id: uid });
      } else if (isOwner) {
        data = await vehiclesAPI.getAll({ page, limit });
      } else {
        data = { vehicles: [], total: 0, page, limit, totalPages: 0 };
      }
      dispatch(fetchVehiclesSuccess(data));
    } catch (err) {
      dispatch(fetchVehiclesFailure(err.response?.data?.message || 'Failed to fetch vehicles'));
    }
  }, [dispatch, page, limit, isOwner]);

  // ✅ FIX: Removed searchTerm from dependencies so typing doesn't spam the API
  useEffect(() => {
    if (isOwner) {
      fetchVehicles();
    } else {
      dispatch(fetchVehiclesSuccess(emptyResult));
    }
  }, [isOwner, dispatch, emptyResult, fetchVehicles]);

  useEffect(() => {
    if (!socket || !user) return;
    if (canManageVehicles) socket.emit('join-admin');
    else if (isOwner) socket.emit('join-user', user.id);

    const handleVehicleEvent = () => {
      if (searchedUser) fetchVehicles(searchedUser.id);
      else if (isOwner) fetchVehicles();
    };

    socket.on('vehicle:created', handleVehicleEvent);
    socket.on('vehicle:transferred', handleVehicleEvent);
    return () => {
      socket.off('vehicle:created', handleVehicleEvent);
      socket.off('vehicle:transferred', handleVehicleEvent);
    };
  }, [socket, user, canManageVehicles, searchedUser, isOwner, fetchVehicles]);

  // ✅ FIX: Client-side filtering for the Owner's search bar
  const filteredVehicles = useMemo(() => {
    if (!searchTerm) return vehicles;
    const term = searchTerm.toLowerCase();
    return vehicles.filter(v => 
      v.make?.toLowerCase().includes(term) ||
      v.model?.toLowerCase().includes(term) ||
      v.license_plate?.toLowerCase().includes(term) ||
      v.vin?.toLowerCase().includes(term)
    );
  }, [vehicles, searchTerm]);

  const handleSearchUser = async () => {
    const uid = searchUid.trim();
    if (!uid) { setSearchError('Enter a user UID to search'); return; }
    if (uid.includes('http://') || uid.includes('https://') || uid.includes('/')) {
      setSearchError('Invalid UID format. Please enter a valid user ID'); return;
    }

    setIsSearching(true); setSearchError('');
    try {
      const userData = await usersAPI.getById(uid);
      setSearchedUser(userData); setPage(1);
      await fetchVehicles(uid);
    } catch (err) {
      setSearchError(err.response?.data?.message || 'User not found');
      setSearchedUser(null);
    } finally { setIsSearching(false); }
  };

  const handleSearchVin = async () => {
    const vin = searchVin.trim();
    if (!vin) { setSearchError('Enter a VIN to search'); return; }

    setIsSearching(true); setSearchError('');
    try {
      const vehicle = await vehiclesAPI.searchByVin(vin);
      if (vehicle) {
        dispatch(fetchVehiclesSuccess({ vehicles: [vehicle], total: 1, page: 1, limit: 1, totalPages: 1 }));
        setSearchedUser(null);
      } else {
        setSearchError('Vehicle with this VIN not found');
        dispatch(fetchVehiclesSuccess(emptyResult));
      }
    } catch (err) {
      setSearchError(err.response?.data?.message || 'Failed to search vehicle');
      dispatch(fetchVehiclesSuccess(emptyResult));
    } finally { setIsSearching(false); }
  };

  const handleClearSearch = () => {
    setSearchUid(''); setSearchVin(''); setSearchType('uid');
    setSearchedUser(null); setSearchError(''); setPage(1);
    dispatch(fetchVehiclesSuccess(emptyResult));
  };

  const handleDeleteClick = (vehicle) => { setVehicleToDelete(vehicle); setDeleteModalOpen(true); };

  const confirmDelete = async () => {
    if (!vehicleToDelete) return;
    dispatch(deleteVehicleStart());
    try {
      await vehiclesAPI.delete(vehicleToDelete.id);
      dispatch(deleteVehicleSuccess(vehicleToDelete.id));
      setDeleteModalOpen(false); setVehicleToDelete(null);
      if (searchedUser) fetchVehicles(searchedUser.id);
      else if (isOwner) fetchVehicles();
    } catch (err) {
      dispatch(deleteVehicleFailure(err.response?.data?.message || 'Failed to delete vehicle'));
    }
  };

  const goToPage = (newPage) => { if (newPage >= 1 && newPage <= totalPages) setPage(newPage); };

  if (isLoading && vehicles.length === 0) return <Loader fullScreen />;

  return (
    <div className="vehicles-page">
      <div className="page-header">
        <h1>{isOwner ? 'My Vehicles' : 'Vehicle Management'}</h1>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {canManageVehicles && (
            <>
              <Link to="/dashboard/vehicles/new" state={searchedUser ? { owner_id: searchedUser.id, owner_name: getFullName(searchedUser) } : undefined}>
                <Button variant="primary"><FaPlus /> Create Vehicle</Button>
              </Link>
              <Link to="/dashboard/vehicles/transfer">
                <Button variant="secondary"><FaArrowRight /> Transfer Vehicle</Button>
              </Link>
            </>
          )}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      {!isOwner && (
        <Card className="search-card" style={{ marginBottom: '1.5rem' }}>
          <h3>Search Vehicles</h3>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="radio" value="uid" checked={searchType === 'uid'} onChange={(e) => { setSearchType(e.target.value); setSearchError(''); setSearchVin(''); }} style={{ cursor: 'pointer' }} />
              <span>Search by User ID</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="radio" value="vin" checked={searchType === 'vin'} onChange={(e) => { setSearchType(e.target.value); setSearchError(''); setSearchUid(''); }} style={{ cursor: 'pointer' }} />
              <span>Search by VIN</span>
            </label>
          </div>

          {searchType === 'uid' && (
            <>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
                <div style={{ flex: 1 }}>
                  <label>User ID (UID)</label>
                  <input type="text" className="input-field" placeholder="Enter user UID..." value={searchUid} onChange={(e) => { setSearchUid(e.target.value); if (searchError) setSearchError(''); }} />
                  {searchError && <p style={{ color: 'var(--error)', fontSize: '0.9rem', marginTop: '0.25rem' }}>{searchError}</p>}
                </div>
                <Button onClick={handleSearchUser} disabled={isSearching}><FaSearch /> {isSearching ? 'Searching...' : 'Search'}</Button>
                {searchedUser && <Button variant="secondary" onClick={handleClearSearch}>Clear</Button>}
              </div>
              {searchedUser && (
                <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'var(--bg-secondary)', borderRadius: '6px' }}>
                  <p><strong>User:</strong> {getFullName(searchedUser)}</p>
                  <p><strong>Role:</strong> {searchedUser.role}</p>
                  {isService && (
                    <Link to="/dashboard/vehicles/new" state={{ owner_id: searchedUser.id, owner_name: getFullName(searchedUser) }}>
                      <Button size="sm" style={{ marginTop: '0.5rem' }}><FaPlus /> Create Vehicle for This User</Button>
                    </Link>
                  )}
                </div>
              )}
            </>
          )}

          {searchType === 'vin' && (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <label>Vehicle Identification Number (VIN)</label>
                <input type="text" className="input-field" placeholder="Enter vehicle VIN..." value={searchVin} onChange={(e) => { setSearchVin(e.target.value); if (searchError) setSearchError(''); }} />
                {searchError && <p style={{ color: 'var(--error)', fontSize: '0.9rem', marginTop: '0.25rem' }}>{searchError}</p>}
              </div>
              <Button onClick={handleSearchVin} disabled={isSearching}><FaSearch /> {isSearching ? 'Searching...' : 'Search'}</Button>
              {vehicles.length > 0 && <Button variant="secondary" onClick={handleClearSearch}>Clear</Button>}
            </div>
          )}
        </Card>
      )}

      {/* ✅ FIX: Wrapped in Card and added className="input-field" for Dark Mode support */}
      {isOwner && (
        <Card className="search-card" style={{ marginBottom: '1.5rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Search Vehicles</label>
            <input
              type="text"
              className="input-field"
              placeholder="Search by make, model, license plate, or VIN..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
            />
          </div>
        </Card>
      )}

      {/* ✅ FIX: Map over filteredVehicles instead of vehicles */}
      {filteredVehicles.length === 0 ? (
        <Card className="empty-state">
          <p>
            {!isOwner && !searchedUser
              ? 'Search for a user to view their vehicles'
              : 'No vehicles found. ' + (searchTerm ? 'Try a different search.' : 'Add your first vehicle!')}
          </p>
        </Card>
      ) : (
        <>
          <div className="vehicles-grid">
            {filteredVehicles.map(vehicle => (
              <Card key={vehicle.id} className="vehicle-card">
                <div className="vehicle-card-header">
                  <h3>{vehicle.make} {vehicle.model}</h3>
                  <span className="vehicle-year">{vehicle.year}</span>
                </div>
                <div className="vehicle-details">
                  <p><strong>License Plate:</strong> {vehicle.license_plate || 'N/A'}</p>
                  <p><strong>VIN:</strong> {vehicle.vin || 'Unavailable'}</p>
                  <p><strong>Current Mileage:</strong> {vehicle.mileage?.toLocaleString()} km</p>
                  <p><strong>Engine:</strong> {vehicle.engine_type || 'Not specified'}</p>
                </div>
                <div className="vehicle-card-actions">
                  <Link to={`/dashboard/vehicles/${vehicle.id}`}>
                    <Button variant="secondary" size="sm"><FaEye /> View</Button>
                  </Link>
                  {canManageVehicles && (
                    <>
                      <Link to={`/dashboard/vehicles/${vehicle.id}/edit`}>
                        <Button variant="secondary" size="sm"><FaEdit /> Edit</Button>
                      </Link>
                      <Button variant="danger" size="sm" onClick={() => handleDeleteClick(vehicle)}><FaTrash /> Delete</Button>
                    </>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button onClick={() => goToPage(page - 1)} disabled={page === 1} className="pagination-prev"><FaChevronLeft /> Previous</button>
              <span className="pagination-info">Page {page} of {totalPages} ({totalCount} total)</span>
              <button onClick={() => goToPage(page + 1)} disabled={page === totalPages} className="pagination-next">Next <FaChevronRight /></button>
            </div>
          )}
        </>
      )}

      <Modal isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Delete Vehicle" size="sm">
        <p>Are you sure you want to delete {vehicleToDelete?.make} {vehicleToDelete?.model}? This action cannot be undone.</p>
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setDeleteModalOpen(false)}>Cancel</Button>
          <Button variant="danger" onClick={confirmDelete}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
};

export default Vehicles;