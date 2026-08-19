import React, { useState, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Clock, 
  Car, 
  User, 
  Phone, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Sparkles, 
  Eye, 
  Search, 
  Filter, 
  ArrowRight,
  MoveHorizontal,
  Plus
} from 'lucide-react';
import Button from '../../../components/common/Button';
import Modal from '../../../components/common/Modal';

/**
 * Format PKR currency
 */
const formatPKR = (amount) => {
  const num = Number(amount) || 0;
  return `PKR ${num.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
};

/**
 * Helper to get date string in YYYY-MM-DD local format
 */
const getLocalDateString = (dateObj) => {
  const d = new Date(dateObj);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Parses appointment date from schedule object
 */
const extractScheduleDate = (s) => {
  const raw = s.scheduled_date || s.next_service_date || s.service_date || s.date || s.created_at;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
};

export default function BookingCalendar({
  schedules = [],
  mode = 'workshop', // 'workshop' | 'owner'
  onRespond,         // (id, action, extra)
  onReschedule,      // (schedule, newDateString)
  onLogService,      // (schedule)
  onNewSchedule,     // (prefilledDate)
  isLoading = false,
}) {
  // Calendar navigation state
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week' | 'day'
  const [selectedDate, setSelectedDate] = useState(new Date());
  
  // Search and status filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'approved' | 'completed' | 'counter_offered'

  // Booking detail inspector modal
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [activeBooking, setActiveBooking] = useState(null);

  // Drag & drop state
  const [draggedBooking, setDraggedBooking] = useState(null);
  const [dragOverDate, setDragOverDate] = useState(null);

  // Counter-offer / Reschedule quick modal
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [targetRescheduleDate, setTargetRescheduleDate] = useState('');
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [rescheduleCost, setRescheduleCost] = useState('');
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);

  // Helper date navigation
  const prevPeriod = () => {
    const d = new Date(currentDate);
    if (viewMode === 'month') {
      d.setMonth(d.getMonth() - 1);
    } else if (viewMode === 'week') {
      d.setDate(d.getDate() - 7);
    } else {
      d.setDate(d.getDate() - 1);
    }
    setCurrentDate(d);
  };

  const nextPeriod = () => {
    const d = new Date(currentDate);
    if (viewMode === 'month') {
      d.setMonth(d.getMonth() + 1);
    } else if (viewMode === 'week') {
      d.setDate(d.getDate() + 7);
    } else {
      d.setDate(d.getDate() + 1);
    }
    setCurrentDate(d);
  };

  const jumpToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  // Filtered schedules
  const filteredSchedules = useMemo(() => {
    return schedules.filter(s => {
      // Status filter
      const normStatus = String(s.status || '').toLowerCase();
      if (statusFilter !== 'all') {
        if (statusFilter === 'pending' && normStatus !== 'pending') return false;
        if (statusFilter === 'approved' && normStatus !== 'approved' && normStatus !== 'accepted') return false;
        if (statusFilter === 'completed' && normStatus !== 'completed') return false;
        if (statusFilter === 'counter_offered' && normStatus !== 'counter_offered' && normStatus !== 'rescheduled') return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const vehicleName = [
          s.vehicle?.make, 
          s.vehicle?.model, 
          s.vehicle?.name, 
          s.vehicle_make, 
          s.vehicle_model, 
          s.vehicle_name
        ].filter(Boolean).join(' ').toLowerCase();
        
        const plate = (s.vehicle?.license_plate || s.vehicle?.registration_number || s.license_plate || '').toLowerCase();
        const customer = (s.owner?.name || s.user?.name || s.customer_name || s.owner_name || '').toLowerCase();
        const title = (s.service_name || s.service_type || s.title || s.description || '').toLowerCase();

        return vehicleName.includes(q) || plate.includes(q) || customer.includes(q) || title.includes(q);
      }

      return true;
    });
  }, [schedules, statusFilter, searchQuery]);

  // Index schedules by date string 'YYYY-MM-DD'
  const schedulesByDate = useMemo(() => {
    const map = {};
    filteredSchedules.forEach(s => {
      const dateObj = extractScheduleDate(s);
      if (dateObj) {
        const dateStr = getLocalDateString(dateObj);
        if (!map[dateStr]) map[dateStr] = [];
        map[dateStr].push(s);
      }
    });
    return map;
  }, [filteredSchedules]);

  // Month grid calculation
  const monthDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sun
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDaysCount = new Date(year, month, 0).getDate();

    const days = [];

    // Previous month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevMonthDaysCount - i);
      days.push({
        date: d,
        dateString: getLocalDateString(d),
        isCurrentMonth: false,
        isToday: getLocalDateString(d) === getLocalDateString(new Date()),
      });
    }

    // Current month days
    for (let day = 1; day <= totalDaysInMonth; day++) {
      const d = new Date(year, month, day);
      days.push({
        date: d,
        dateString: getLocalDateString(d),
        isCurrentMonth: true,
        isToday: getLocalDateString(d) === getLocalDateString(new Date()),
      });
    }

    // Next month padding to fill complete 6 weeks (42 cells) or 5 weeks (35 cells)
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      days.push({
        date: d,
        dateString: getLocalDateString(d),
        isCurrentMonth: false,
        isToday: getLocalDateString(d) === getLocalDateString(new Date()),
      });
    }

    return days;
  }, [currentDate]);

  // Week days calculation
  const weekDays = useMemo(() => {
    const curr = new Date(currentDate);
    const dayOfWeek = curr.getDay(); // 0 is Sunday
    const sunday = new Date(curr);
    sunday.setDate(curr.getDate() - dayOfWeek);

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      days.push({
        date: d,
        dateString: getLocalDateString(d),
        isToday: getLocalDateString(d) === getLocalDateString(new Date()),
      });
    }
    return days;
  }, [currentDate]);

  // Status badge styling helper
  const getStatusBadgeStyle = (status) => {
    const s = String(status || '').toLowerCase();
    switch (s) {
      case 'approved':
      case 'accepted':
        return {
          bg: 'bg-emerald-500/10 text-emerald-700 border-emerald-300',
          dot: 'bg-emerald-500',
          label: 'Confirmed'
        };
      case 'completed':
        return {
          bg: 'bg-blue-500/10 text-blue-700 border-blue-300',
          dot: 'bg-blue-500',
          label: 'Completed'
        };
      case 'cancelled':
      case 'rejected':
        return {
          bg: 'bg-rose-500/10 text-rose-700 border-rose-300',
          dot: 'bg-rose-500',
          label: 'Cancelled'
        };
      case 'counter_offered':
      case 'rescheduled':
        return {
          bg: 'bg-purple-500/10 text-purple-700 border-purple-300',
          dot: 'bg-purple-500',
          label: 'Counter-Offer'
        };
      case 'pending':
      default:
        return {
          bg: 'bg-amber-500/10 text-amber-700 border-amber-300',
          dot: 'bg-amber-500',
          label: 'Pending'
        };
    }
  };

  // Drag & Drop handlers
  const handleDragStart = (e, schedule) => {
    setDraggedBooking(schedule);
    e.dataTransfer.setData('text/plain', schedule.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e, dateString) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverDate !== dateString) {
      setDragOverDate(dateString);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetDateStr) => {
    e.preventDefault();
    setDragOverDate(null);
    if (!draggedBooking) return;

    const originalDate = extractScheduleDate(draggedBooking);
    const originalDateStr = originalDate ? getLocalDateString(originalDate) : '';

    if (originalDateStr === targetDateStr) {
      setDraggedBooking(null);
      return;
    }

    // Open reschedule/counter-offer modal or trigger reschedule
    setActiveBooking(draggedBooking);
    setTargetRescheduleDate(targetDateStr);
    setRescheduleCost(draggedBooking.estimated_cost || draggedBooking.price || '');
    setRescheduleNotes(
      mode === 'workshop' 
        ? `Rescheduled slot to ${new Date(targetDateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} via Workshop Calendar.`
        : ''
    );
    setRescheduleModalOpen(true);
    setDraggedBooking(null);
  };

  const submitReschedule = async () => {
    if (!activeBooking || !targetRescheduleDate) return;
    setRescheduleSubmitting(true);
    try {
      if (mode === 'workshop' && onRespond) {
        await onRespond(activeBooking.id, 'reschedule', {
          counter_date: targetRescheduleDate,
          counter_cost: rescheduleCost ? Number(rescheduleCost) : undefined,
          notes: rescheduleNotes
        });
      } else if (onReschedule) {
        await onReschedule(activeBooking, targetRescheduleDate, {
          notes: rescheduleNotes,
          cost: rescheduleCost
        });
      }
      setRescheduleModalOpen(false);
      setInspectModalOpen(false);
    } catch (err) {
      console.error('Failed to reschedule:', err);
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const openInspector = (booking) => {
    setActiveBooking(booking);
    setInspectModalOpen(true);
  };

  const getVehicleDisplay = (s) => {
    if (s.vehicle && typeof s.vehicle === 'object') {
      const make = s.vehicle.make || '';
      const model = s.vehicle.model || '';
      if (make || model) return `${make} ${model}`.trim();
      if (s.vehicle.name) return s.vehicle.name;
    }
    if (s.vehicle_make || s.vehicle_model) {
      return `${s.vehicle_make || ''} ${s.vehicle_model || ''}`.trim();
    }
    return s.vehicle_name || 'Vehicle';
  };

  const getCustomerDisplay = (s) => {
    if (s.owner && typeof s.owner === 'object') return s.owner.name;
    if (s.user && typeof s.user === 'object') return s.user.name;
    return s.customer_name || s.owner_name || 'Customer';
  };

  const getCustomerPhone = (s) => {
    return s.owner?.phone || s.user?.phone || s.customer_phone || s.phone || null;
  };

  const selectedDateStr = getLocalDateString(selectedDate);
  const selectedDayBookings = schedulesByDate[selectedDateStr] || [];

  return (
    <div className="space-y-4">
      {/* Calendar Top Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Navigation & Header */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={prevPeriod}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all cursor-pointer"
              title="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:text-blue-600 hover:bg-white rounded-lg transition-all cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={nextPeriod}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all cursor-pointer"
              title="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight m-0 min-w-[180px]">
            {viewMode === 'month' && currentDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
            {viewMode === 'week' && `Week of ${weekDays[0].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${weekDays[6].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
            {viewMode === 'day' && currentDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
          </h2>
        </div>

        {/* View Mode Switcher + Drag Info Hint */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-500 font-medium bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
            <MoveHorizontal className="w-3.5 h-3.5 text-blue-500" />
            <span>Drag cards to reschedule</span>
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            {['month', 'week', 'day'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setViewMode(v)}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all capitalize cursor-pointer ${
                  viewMode === v
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          {onNewSchedule && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onNewSchedule(selectedDateStr)}
              className="flex items-center gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white rounded-xl"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Book Appointment</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter & Search Ribbon */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Status Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {[
            { id: 'all', label: 'All' },
            { id: 'pending', label: 'Pending' },
            { id: 'approved', label: 'Confirmed' },
            { id: 'counter_offered', label: 'Counter-Offers' },
            { id: 'completed', label: 'Completed' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Field */}
        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search vehicle, license, client..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────
          MONTH VIEW
      ──────────────────────────────────────────────────────────── */}
      {viewMode === 'month' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          {/* Days of Week Header */}
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-center text-xs font-bold text-slate-600 py-2.5">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
              <div key={d} className={i === 0 || i === 6 ? 'text-slate-400' : ''}>
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Grid Cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {monthDays.map((cell) => {
              const dayBookings = schedulesByDate[cell.dateString] || [];
              const isSelected = selectedDateStr === cell.dateString;
              const isHovered = dragOverDate === cell.dateString;

              return (
                <div
                  key={cell.dateString}
                  onDragOver={(e) => handleDragOver(e, cell.dateString)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, cell.dateString)}
                  onClick={() => setSelectedDate(cell.date)}
                  className={`min-h-[105px] sm:min-h-[120px] p-1.5 sm:p-2 flex flex-col transition-all cursor-pointer relative ${
                    !cell.isCurrentMonth ? 'bg-slate-50/40 text-slate-400' : 'bg-white text-slate-800'
                  } ${cell.isToday ? 'bg-blue-50/20' : ''} ${
                    isSelected ? 'ring-2 ring-blue-500 ring-inset z-10' : ''
                  } ${isHovered ? 'bg-blue-100/70 ring-2 ring-blue-600 ring-dashed' : ''}`}
                >
                  {/* Date Number Badge */}
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${
                        cell.isToday
                          ? 'bg-blue-600 text-white'
                          : cell.isCurrentMonth
                          ? 'text-slate-800'
                          : 'text-slate-400'
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>

                    {dayBookings.length > 0 && (
                      <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700">
                        {dayBookings.length}
                      </span>
                    )}
                  </div>

                  {/* Appointments Chips (Visible up to 3) */}
                  <div className="flex-1 space-y-1 overflow-y-auto max-h-[80px] no-scrollbar">
                    {dayBookings.slice(0, 3).map((s) => {
                      const badge = getStatusBadgeStyle(s.status);
                      return (
                        <div
                          key={s.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, s)}
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspector(s);
                          }}
                          className={`px-1.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold border truncate transition-transform hover:scale-[1.02] shadow-2xs cursor-grab active:cursor-grabbing flex items-center gap-1 ${badge.bg}`}
                          title={`${getVehicleDisplay(s)} - ${s.service_name || s.service_type || 'Service'}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${badge.dot}`} />
                          <span className="truncate font-bold text-slate-900">{getVehicleDisplay(s)}</span>
                        </div>
                      );
                    })}

                    {dayBookings.length > 3 && (
                      <div className="text-[10px] font-bold text-blue-600 pl-1">
                        +{dayBookings.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────
          WEEK VIEW
      ──────────────────────────────────────────────────────────── */}
      {viewMode === 'week' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            {weekDays.map((col) => {
              const dayBookings = schedulesByDate[col.dateString] || [];
              const isToday = col.isToday;
              const isHovered = dragOverDate === col.dateString;

              return (
                <div
                  key={col.dateString}
                  onDragOver={(e) => handleDragOver(e, col.dateString)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, col.dateString)}
                  className={`min-h-[360px] flex flex-col p-3 transition-colors ${
                    isToday ? 'bg-blue-50/30' : 'bg-white'
                  } ${isHovered ? 'bg-blue-100/60 ring-2 ring-blue-600 ring-dashed' : ''}`}
                >
                  {/* Column Header */}
                  <div className="border-b border-slate-100 pb-2 mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-500 uppercase">
                        {col.date.toLocaleDateString('en-US', { weekday: 'short' })}
                      </p>
                      <p className={`text-base font-extrabold ${isToday ? 'text-blue-600' : 'text-slate-900'}`}>
                        {col.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {dayBookings.length}
                    </span>
                  </div>

                  {/* Appointments in Column */}
                  <div className="flex-1 space-y-2">
                    {dayBookings.length === 0 ? (
                      <div className="h-full flex items-center justify-center border border-dashed border-slate-200 rounded-xl p-4 text-center">
                        <span className="text-xs text-slate-400 font-medium">No bookings</span>
                      </div>
                    ) : (
                      dayBookings.map((s) => {
                        const badge = getStatusBadgeStyle(s.status);
                        return (
                          <div
                            key={s.id}
                            draggable
                            onDragStart={(e) => handleDragStart(e, s)}
                            onClick={() => openInspector(s)}
                            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-xs transition-all cursor-grab active:cursor-grabbing space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.bg}`}>
                                {badge.label}
                              </span>
                              <span className="text-[10px] font-bold text-slate-500">
                                {s.scheduled_time || 'All Day'}
                              </span>
                            </div>

                            <div>
                              <p className="text-xs font-bold text-slate-900 m-0 truncate">
                                {getVehicleDisplay(s)}
                              </p>
                              <p className="text-[11px] text-slate-500 m-0 truncate">
                                {s.service_name || s.service_type || 'General Service'}
                              </p>
                            </div>

                            {mode === 'workshop' && (
                              <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1 truncate pt-1 border-t border-slate-100">
                                <User className="w-3 h-3 text-slate-400" />
                                <span className="truncate">{getCustomerDisplay(s)}</span>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────
          DAY / AGENDA VIEW
      ──────────────────────────────────────────────────────────── */}
      {viewMode === 'day' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 m-0">
                Agenda for {currentDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 m-0">
                {selectedDayBookings.length} appointments scheduled on this date
              </p>
            </div>
            {onNewSchedule && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNewSchedule(getLocalDateString(currentDate))}
                className="text-xs"
              >
                + Add Appointment
              </Button>
            )}
          </div>

          {selectedDayBookings.length === 0 ? (
            <div className="py-12 text-center">
              <CalendarIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700 m-0">No bookings scheduled for this date</p>
              <p className="text-xs text-slate-500 mt-1">Select another date or click "Add Appointment" above.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {selectedDayBookings.map((s) => {
                const badge = getStatusBadgeStyle(s.status);
                const phone = getCustomerPhone(s);

                return (
                  <div
                    key={s.id}
                    onClick={() => openInspector(s)}
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/80 p-3 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 shrink-0">
                        <Car className="w-5 h-5" />
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-slate-900 m-0">
                            {getVehicleDisplay(s)}
                          </h4>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.bg}`}>
                            {badge.label}
                          </span>
                          {(s.vehicle?.license_plate || s.license_plate) && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                              {s.vehicle?.license_plate || s.license_plate}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 mt-1 m-0">
                          <span className="font-semibold text-slate-800">{s.service_name || s.service_type || 'Service'}</span>
                          {s.description && ` — ${s.description}`}
                        </p>

                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-500 flex-wrap">
                          {mode === 'workshop' && (
                            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              {getCustomerDisplay(s)}
                            </span>
                          )}
                          {phone && (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <Phone className="w-3.5 h-3.5 text-slate-400" />
                              {phone}
                            </span>
                          )}
                          {(s.estimated_cost || s.price) && (
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                              {formatPKR(s.estimated_cost || s.price)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openInspector(s);
                        }}
                        className="text-xs"
                      >
                        Inspect Details
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────
          SELECTED DAY DRAWER (When clicking on a day in Month View)
      ──────────────────────────────────────────────────────────── */}
      {viewMode === 'month' && selectedDayBookings.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 animate-fade-up">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 m-0">
                Scheduled Appointments for {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </h3>
              <p className="text-xs text-slate-500 m-0 mt-0.5">
                {selectedDayBookings.length} bookings on this date
              </p>
            </div>
            <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-xl">
              Selected Day
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {selectedDayBookings.map((s) => {
              const badge = getStatusBadgeStyle(s.status);
              return (
                <div
                  key={s.id}
                  onClick={() => openInspector(s)}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-blue-300 hover:shadow-xs transition-all cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.bg}`}>
                      {badge.label}
                    </span>
                    <span className="text-xs font-bold text-emerald-700">
                      {s.estimated_cost || s.price ? formatPKR(s.estimated_cost || s.price) : 'Flexible Cost'}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-900 m-0 truncate">
                      {getVehicleDisplay(s)}
                    </h4>
                    <p className="text-xs text-slate-600 m-0 truncate mt-0.5">
                      {s.service_name || s.service_type || 'Service Item'}
                    </p>
                  </div>

                  {mode === 'workshop' && (
                    <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-200/60">
                      <span className="truncate">{getCustomerDisplay(s)}</span>
                      <span className="font-semibold text-blue-600">Inspect &rarr;</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────
          INSPECTION & QUICK ACTION MODAL
      ──────────────────────────────────────────────────────────── */}
      {inspectModalOpen && activeBooking && (
        <Modal
          isOpen={inspectModalOpen}
          onClose={() => setInspectModalOpen(false)}
          title="Booking Dossier & Action Console"
          size="lg"
        >
          <div className="space-y-4">
            {/* Top Overview Banner */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 m-0">
                    {getVehicleDisplay(activeBooking)}
                  </h3>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getStatusBadgeStyle(activeBooking.status).bg}`}>
                    {getStatusBadgeStyle(activeBooking.status).label}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 m-0">
                  {activeBooking.service_name || activeBooking.service_type || 'Maintenance Schedule'}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs font-medium text-slate-500 m-0">Estimated Cost</p>
                <p className="text-base font-extrabold text-emerald-700 m-0">
                  {activeBooking.estimated_cost || activeBooking.price ? formatPKR(activeBooking.estimated_cost || activeBooking.price) : 'To be confirmed'}
                </p>
              </div>
            </div>

            {/* Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <span className="text-slate-400 font-bold block mb-1">SCHEDULED DATE & TIME</span>
                <p className="text-slate-900 font-semibold m-0">
                  {extractScheduleDate(activeBooking)?.toLocaleDateString('en-US', {
                    weekday: 'short',
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                  }) || 'Flexible Date'}
                </p>
                {activeBooking.scheduled_time && (
                  <p className="text-slate-500 font-medium m-0 mt-0.5">Time slot: {activeBooking.scheduled_time}</p>
                )}
              </div>

              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <span className="text-slate-400 font-bold block mb-1">VEHICLE IDENTIFIER</span>
                <p className="text-slate-900 font-semibold m-0">
                  Plate: {activeBooking.vehicle?.license_plate || activeBooking.license_plate || 'Unassigned'}
                </p>
                {(activeBooking.vehicle?.mileage || activeBooking.mileage) && (
                  <p className="text-slate-500 font-medium m-0 mt-0.5">
                    Odometer: {(activeBooking.vehicle?.mileage || activeBooking.mileage).toLocaleString()} km
                  </p>
                )}
              </div>

              {mode === 'workshop' && (
                <div className="p-3 bg-white rounded-xl border border-slate-200 sm:col-span-2">
                  <span className="text-slate-400 font-bold block mb-1">CUSTOMER CONTACT</span>
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <p className="text-slate-900 font-semibold m-0">
                      {getCustomerDisplay(activeBooking)}
                    </p>
                    {getCustomerPhone(activeBooking) && (
                      <a
                        href={`tel:${getCustomerPhone(activeBooking)}`}
                        className="text-blue-600 hover:underline font-bold inline-flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        {getCustomerPhone(activeBooking)}
                      </a>
                    )}
                  </div>
                </div>
              )}

              {activeBooking.notes && (
                <div className="p-3 bg-white rounded-xl border border-slate-200 sm:col-span-2">
                  <span className="text-slate-400 font-bold block mb-1">CUSTOMER NOTES & REMARKS</span>
                  <p className="text-slate-700 leading-relaxed m-0">{activeBooking.notes}</p>
                </div>
              )}
            </div>

            {/* Quick Actions Footer */}
            <div className="border-t border-slate-200 pt-4 flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setTargetRescheduleDate(extractScheduleDate(activeBooking) ? getLocalDateString(extractScheduleDate(activeBooking)) : '');
                  setRescheduleCost(activeBooking.estimated_cost || activeBooking.price || '');
                  setRescheduleNotes('');
                  setRescheduleModalOpen(true);
                }}
                className="px-3 py-2 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-xl border border-purple-200 transition-colors cursor-pointer"
              >
                Propose New Slot / Counter-Offer
              </button>

              <div className="flex items-center gap-2">
                {mode === 'workshop' && onRespond && String(activeBooking.status).toLowerCase() === 'pending' && (
                  <>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        if (window.confirm('Decline this service appointment?')) {
                          onRespond(activeBooking.id, 'reject');
                          setInspectModalOpen(false);
                        }
                      }}
                      className="text-xs"
                    >
                      Decline
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        onRespond(activeBooking.id, 'accept');
                        setInspectModalOpen(false);
                      }}
                      className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Accept Booking
                    </Button>
                  </>
                )}

                {onLogService && String(activeBooking.status).toLowerCase() !== 'completed' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setInspectModalOpen(false);
                      onLogService(activeBooking);
                    }}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Log as Service Record
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ───────────────────────────────────────────────────────────
          RESCHEDULE / COUNTER-OFFER MODAL
      ──────────────────────────────────────────────────────────── */}
      {rescheduleModalOpen && activeBooking && (
        <Modal
          isOpen={rescheduleModalOpen}
          onClose={() => setRescheduleModalOpen(false)}
          title="Reschedule / Propose Counter-Offer"
          size="md"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-500 m-0">
              Update the scheduled date or propose a counter-offer slot for {getVehicleDisplay(activeBooking)}.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Proposed Date *
                </label>
                <input
                  type="date"
                  value={targetRescheduleDate}
                  onChange={(e) => setTargetRescheduleDate(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Estimated Cost (PKR)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 8500"
                  value={rescheduleCost}
                  onChange={(e) => setRescheduleCost(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Message / Remarks to Customer
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g., Slot moved to accommodate hoist availability. Let us know if this works."
                  value={rescheduleNotes}
                  onChange={(e) => setRescheduleNotes(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRescheduleModalOpen(false)}
                disabled={rescheduleSubmitting}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={submitReschedule}
                disabled={rescheduleSubmitting || !targetRescheduleDate}
                className="text-xs bg-blue-600 hover:bg-blue-700 text-white"
              >
                {rescheduleSubmitting ? 'Submitting...' : 'Confirm Reschedule'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
