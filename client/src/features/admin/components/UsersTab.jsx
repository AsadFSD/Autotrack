import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FaToggleOn, FaToggleOff, FaTrash, FaEdit, FaSearch, FaUser, FaTag } from 'react-icons/fa';
import { adminAPI } from '../adminAPI';
import { getFullName } from '../../../utils/nameUtils';
import {
  fetchUsersStart,
  fetchUsersSuccess,
  fetchUsersFailure,
  toggleUserStatusStart,
  toggleUserStatusSuccess,
  toggleUserStatusFailure,
  deleteUserStart,
  deleteUserSuccess,
  deleteUserFailure,
  updateUserStart,
  updateUserFailure,
} from '../adminSlice';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';
import Card from '../../../components/common/Card';
import UserServiceHistory from '../../services/components/UserServiceHistory';

const UsersTab = () => {
  const dispatch = useDispatch();
  const { users, isLoading, error } = useSelector((state) => state.admin);
  const [searchTerm, setSearchTerm] = useState('');
  const [uidSearch, setUidSearch] = useState('');
  const [uidError, setUidError] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [deleteModal, setDeleteModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
  });

  const fetchUsers = useCallback(async () => {
    dispatch(fetchUsersStart());
    try {
      const data = await adminAPI.getAllUsers();
      dispatch(fetchUsersSuccess(data));
    } catch (err) {
      dispatch(fetchUsersFailure(err.response?.data?.message || 'Failed to fetch users'));
    }
  }, [dispatch]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleToggleStatus = async (userId) => {
    dispatch(toggleUserStatusStart());
    try {
      const updatedUser = await adminAPI.toggleUserStatus(userId);
      dispatch(toggleUserStatusSuccess(updatedUser));
    } catch (err) {
      dispatch(toggleUserStatusFailure(err.response?.data?.message || 'Failed to toggle status'));
    }
  };

  const handleDeleteClick = (user) => {
    setSelectedUser(user);
    setDeleteModal(true);
  };

  const confirmDelete = async () => {
    if (!selectedUser) return;
    dispatch(deleteUserStart());
    try {
      await adminAPI.deleteUser(selectedUser.id);
      dispatch(deleteUserSuccess(selectedUser.id));
      setDeleteModal(false);
      setSelectedUser(null);
    } catch (err) {
      dispatch(deleteUserFailure(err.response?.data?.message || 'Failed to delete user'));
    }
  };

  const handleEditClick = (user) => {
    setSelectedUser(user);
    setEditForm({
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      email: user.email,
    });
    setEditModal(true);
  };

  const handleEditChange = (e) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
  };

  const handleEditSubmit = async () => {
    if (!selectedUser) return;
    dispatch(updateUserStart());
    try {
      await adminAPI.updateUser(selectedUser.id, editForm);
      await fetchUsers();
      setEditModal(false);
      setSelectedUser(null);
    } catch (err) {
      dispatch(updateUserFailure(err.response?.data?.message || 'Failed to update user'));
    }
  };

  const filteredUsers = users.filter(u =>
    getFullName(u)?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.role?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (isLoading && users.length === 0) return <Loader />;

  return (
    <div className="space-y-6">
      {/* Header & Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">User Directory & Permissions</h2>
          <p className="text-xs text-slate-500 mt-0.5">Search, monitor active sessions, update profiles, and manage system access.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-xl shadow-2xs text-xs font-bold text-slate-700">
            Total Users: <span className="text-blue-600 font-extrabold">{users.length}</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Search by User UUID</label>
            <div className="flex items-center gap-2">
              <input
                className="input-field w-full text-xs font-mono"
                type="text"
                value={uidSearch}
                onChange={(e) => {
                  setUidSearch(e.target.value);
                  if (uidError) setUidError('');
                }}
                placeholder="e.g. 513409c0-fa5d-4643..."
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={async () => {
                  const uid = uidSearch.trim();
                  if (!uid) {
                    setUidError('Enter a user UID');
                    return;
                  }
                  try {
                    const data = await adminAPI.getUserById(uid);
                    const oneUser = data.user || data;
                    dispatch(fetchUsersSuccess([oneUser]));
                    setUidError('');
                  } catch (err) {
                    setUidError(err.response?.data?.message || 'User UID not found');
                  }
                }}
              >
                Search
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setUidSearch('');
                  setUidError('');
                  fetchUsers();
                }}
              >
                Reset
              </Button>
            </div>
            {uidError && <span className="text-xs font-semibold text-rose-600 mt-1 block">{uidError}</span>}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Quick Search & Filter</label>
            <div className="relative">
              <input
                type="text"
                placeholder="Filter by name, email, or role..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-field w-full text-xs pl-8"
              />
              <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold border border-rose-200">
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        {filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <FaUser className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm font-semibold text-slate-600">No users match your criteria.</p>
            <p className="text-xs text-slate-400 mt-1">Try refining your search keyword or clearing filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
                <tr>
                  <th className="p-3.5">User</th>
                  <th className="p-3.5">Email</th>
                  <th className="p-3.5">Role</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Joined</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredUsers.map((user) => {
                  const roleUpper = String(user.role || '').toUpperCase();
                  const roleBadgeClass =
                    roleUpper === 'ADMIN'
                      ? 'bg-purple-100 text-purple-800 border-purple-200'
                      : roleUpper === 'SERVICE'
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : 'bg-blue-100 text-blue-800 border-blue-200';

                  return (
                    <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                            {getFullName(user)?.charAt(0).toUpperCase() || 'U'}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block">{getFullName(user) || 'Unnamed'}</span>
                            <span className="font-mono text-[10px] text-slate-400">{user.id?.substring(0, 8)}...</span>
                          </div>
                        </div>
                      </td>

                      <td className="p-3.5 text-slate-600 font-medium">{user.email}</td>

                      <td className="p-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${roleBadgeClass}`}>
                          {roleUpper}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          user.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="p-3.5 text-slate-500">
                        {user.created_at ? new Date(user.created_at).toLocaleDateString('en-GB') : '—'}
                      </td>

                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                            onClick={() => handleToggleStatus(user.id)}
                            title={user.is_active ? 'Deactivate user' : 'Activate user'}
                          >
                            {user.is_active ? <FaToggleOn className="w-4 h-4 text-emerald-600" /> : <FaToggleOff className="w-4 h-4 text-slate-400" />}
                          </button>
                          <button
                            type="button"
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 transition-colors cursor-pointer"
                            onClick={() => handleEditClick(user)}
                            title="Edit user details"
                          >
                            <FaEdit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 transition-colors cursor-pointer"
                            onClick={() => handleDeleteClick(user)}
                            title="Delete user"
                          >
                            <FaTrash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal isOpen={deleteModal} onClose={() => setDeleteModal(false)} title="Delete User" size="sm">
        <p className="text-xs text-slate-600">
          Are you sure you want to delete <strong className="text-slate-900">{getFullName(selectedUser)}</strong>? This action will revoke credentials and cannot be undone.
        </p>
        <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
          <Button variant="secondary" onClick={() => setDeleteModal(false)}>Cancel</Button>
          <Button variant="danger" onClick={confirmDelete}>Delete User</Button>
        </div>
      </Modal>

      <Modal isOpen={editModal} onClose={() => setEditModal(false)} title="Edit User Profile" size="md">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">First Name</label>
              <input type="text" name="first_name" value={editForm.first_name || ''} onChange={handleEditChange} className="input-field w-full" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Last Name</label>
              <input type="text" name="last_name" value={editForm.last_name || ''} onChange={handleEditChange} className="input-field w-full" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Email Address</label>
            <input type="email" name="email" value={editForm.email || ''} onChange={handleEditChange} className="input-field w-full" />
          </div>

          {selectedUser && (
            <div className="pt-3">
              <UserServiceHistory userId={selectedUser.id} title={`Service History: ${getFullName(selectedUser)}`} />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setEditModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleEditSubmit}>Save Changes</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default UsersTab;