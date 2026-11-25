import axiosInstance from '../../services/axiosInstance';

const STORAGE_KEY = 'autotrack_workshop_technicians';

export const DEFAULT_TECHNICIANS = [];

const loadFromStorage = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('Error reading workshop technicians from storage:', err);
    return [];
  }
};

const saveToStorage = (list) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('Error saving workshop technicians to storage:', err);
  }
};

export const techniciansAPI = {
  getTechnicians: async (params = {}) => {
    let localList = loadFromStorage();

    try {
      const res = await axiosInstance.get('/service-centers/members', { params });
      const apiMembers = res.data?.members || res.data || [];
      if (Array.isArray(apiMembers) && apiMembers.length > 0) {
        const combined = [...localList];
        apiMembers.forEach((m) => {
          const mName = m.member_name || (m.first_name ? `${m.first_name} ${m.last_name || ''}`.trim() : m.name);
          const exists = combined.some(
            (c) => c.id === m.id || (mName && c.name?.toLowerCase() === mName.toLowerCase())
          );
          if (!exists) {
            combined.push({
              id: m.id || `tech-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
              name: mName || 'Technician',
              role: m.role || 'Mechanic / Technician',
              phone: m.phone || '',
              status: m.status || 'active',
              specialties: m.specialties || [],
              created_at: m.created_at || m.joined_at || new Date().toISOString(),
            });
          }
        });
        saveToStorage(combined);
        return combined;
      }
    } catch {
    }
    return localList;
  },

  addTechnician: async ({ name, role, phone, specialties = [], status = 'active' }) => {
    if (!name || !name.trim()) {
      throw new Error('Technician name is required');
    }

    const newTech = {
      id: `tech-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: name.trim(),
      role: role?.trim() || 'General Technician',
      phone: phone?.trim() || '',
      status: status || 'active',
      specialties: Array.isArray(specialties) ? specialties : [],
      created_at: new Date().toISOString(),
    };

    const current = loadFromStorage();
    const updated = [newTech, ...current];
    saveToStorage(updated);

    try {
      await axiosInstance.post('/service-centers/members', {
        name: newTech.name,
        role: 'technician',
        phone: newTech.phone,
        specialties: newTech.specialties,
      });
    } catch {
    }

    return newTech;
  },

  updateTechnician: async (id, updates) => {
    const current = loadFromStorage();
    const updated = current.map((tech) => {
      if (tech.id === id) {
        return {
          ...tech,
          ...updates,
          name: updates.name ? updates.name.trim() : tech.name,
          updated_at: new Date().toISOString(),
        };
      }
      return tech;
    });
    saveToStorage(updated);

    try {
      await axiosInstance.put(`/service-centers/members/${id}`, updates);
    } catch {
    }

    return updated.find((t) => t.id === id);
  },

  deleteTechnician: async (id) => {
    const current = loadFromStorage();
    const updated = current.filter((tech) => tech.id !== id);
    saveToStorage(updated);

    try {
      await axiosInstance.delete(`/service-centers/members/${id}`);
    } catch {
    }

    return true;
  },

  resetDefaults: () => {
    saveToStorage(DEFAULT_TECHNICIANS);
    return DEFAULT_TECHNICIANS;
  },
};
