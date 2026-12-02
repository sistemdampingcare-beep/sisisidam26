import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CheckCircle2,
  Plus,
  Edit2,
  Eye,
  UploadCloud,
  Trash2,
  ExternalLink,
  Clock,
  MapPin,
} from 'lucide-react';
import {
  Booking,
  BookingAssignment,
  Client,
  Region,
  ServiceItem,
  TeamMember,
} from '../../types/database';
import {
  deleteBookingCalendarEvent,
  GoogleCalendarEventItem,
  listCalendarEventsForMonth,
  upsertBookingCalendarEvent,
} from '../../services/googleCalendarService';
import { updateDocument } from '../../services/firestoreCrud';
import { logActivity } from '../../services/activityService';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { StatusLabel, getBookingStatusTone } from '../ui/StatusLabel';
import { Modal } from '../ui/Modal';
import { formatDate, todayISO } from '../../lib/formatters';

export interface PlannerBooking extends Booking {
  client?: Client;
  region?: Region;
  service?: ServiceItem;
  assignments?: Array<BookingAssignment & { team_member?: TeamMember }>;
}

interface MonthlyBookingPlannerProps {
  bookings: PlannerBooking[];
  onCreateBookingForDate: (dateISO: string) => void;
  onEditBooking: (booking: PlannerBooking) => void;
  onViewBooking: (booking: PlannerBooking) => void;
  onRefreshBookings: () => Promise<void>;
}

type PendingCalendarAction =
  | { type: 'upsert'; booking: PlannerBooking }
  | { type: 'delete'; booking: PlannerBooking }
  | { type: 'bulk'; bookings: PlannerBooking[] }
  | null;

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function toISO(year: number, monthZero: number, day: number): string {
  return `${year}-${String(monthZero + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatLongDateID(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getChipStyle(status: string): string {
  if (status === 'Selesai') return 'bg-[#e7f6f0] text-[#1f7d5a] border-[#bde6d5]';
  if (status === 'Dibatalkan') return 'bg-[#fbecee] text-dc-danger border-[#f3c5c9] line-through opacity-75';
  if (status === 'Terjadwal' || status === 'Sedang Berlangsung') {
    return 'bg-dc-pink-light text-[#a84673] border-[#f4a6c8]';
  }
  return 'bg-dc-blue-light text-[#2c6da0] border-[#c4e1f9]';
}

export const MonthlyBookingPlanner: React.FC<MonthlyBookingPlannerProps> = ({
  bookings,
  onCreateBookingForDate,
  onEditBooking,
  onViewBooking,
  onRefreshBookings,
}) => {
  const { user, calendarAccessToken, connectGoogleCalendar, clearCalendarToken } = useAuth();
  const { showToast } = useToast();

  const today = todayISO();
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const [gcalEvents, setGcalEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [gcalLoading, setGcalLoading] = useState(false);
  const [showGcalEvents, setShowGcalEvents] = useState(true);
  const [pendingAction, setPendingAction] = useState<PendingCalendarAction>(null);
  const [executingAction, setExecutingAction] = useState(false);

  const loadGcalEvents = useCallback(
    async (token: string, year: number, month: number) => {
      setGcalLoading(true);
      try {
        const events = await listCalendarEventsForMonth(token, year, month);
        setGcalEvents(events);
      } catch (err: any) {
        if (err?.message === 'CALENDAR_UNAUTHORIZED') {
          clearCalendarToken();
          setGcalEvents([]);
          showToast('Sesi Google Calendar berakhir. Silakan hubungkan kembali.', 'info');
        } else {
          showToast(err?.message || 'Gagal memuat jadwal Google Calendar.', 'error');
        }
      } finally {
        setGcalLoading(false);
      }
    },
    [clearCalendarToken, showToast]
  );

  useEffect(() => {
    if (calendarAccessToken) {
      loadGcalEvents(calendarAccessToken, currentYear, currentMonth);
    } else {
      setGcalEvents([]);
    }
  }, [calendarAccessToken, currentYear, currentMonth, loadGcalEvents]);

  const handleConnectCalendar = async () => {
    try {
      const token = await connectGoogleCalendar();
      if (token) {
        showToast('Google Calendar berhasil terhubung.', 'success');
        await loadGcalEvents(token, currentYear, currentMonth);
      }
    } catch (err: any) {
      showToast(err?.message || 'Gagal menghubungkan Google Calendar.', 'error');
    }
  };

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentYear((y) => y - 1);
      setCurrentMonth(11);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentYear((y) => y + 1);
      setCurrentMonth(0);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
    setSelectedDate(todayISO());
  };

  // Bangun grid 35 atau 42 hari (Senin -> Minggu)
  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    // getDay(): 0 = Min, 1 = Sen ... -> ubah agar 0 = Sen, 6 = Min
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const prevMonthLastDay = new Date(currentYear, currentMonth, 0).getDate();
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;

    const nextYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;

    const cells: Array<{ dateISO: string; day: number; isCurrentMonth: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const day = prevMonthLastDay - i;
      cells.push({ dateISO: toISO(prevYear, prevMonth, day), day, isCurrentMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ dateISO: toISO(currentYear, currentMonth, d), day: d, isCurrentMonth: true });
    }

    const totalNeeded = cells.length <= 35 ? 35 : 42;
    let nextDay = 1;
    while (cells.length < totalNeeded) {
      cells.push({
        dateISO: toISO(nextYear, nextMonth, nextDay),
        day: nextDay,
        isCurrentMonth: false,
      });
      nextDay++;
    }

    return cells;
  }, [currentYear, currentMonth]);

  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

  const monthBookings = useMemo(
    () => bookings.filter((b) => (b.execution_date || '').startsWith(monthPrefix)),
    [bookings, monthPrefix]
  );

  const syncedEventIds = useMemo(
    () => new Set(bookings.map((b) => b.google_calendar_event_id).filter(Boolean) as string[]),
    [bookings]
  );

  const externalGcalEvents = useMemo(
    () => gcalEvents.filter((ev) => !syncedEventIds.has(ev.id)),
    [gcalEvents, syncedEventIds]
  );

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, PlannerBooking[]>();
    bookings.forEach((b) => {
      const key = b.execution_date;
      if (!key) return;
      const list = map.get(key) || [];
      list.push(b);
      map.set(key, list);
    });
    map.forEach((list) =>
      list.sort((a, b) => (a.start_time || '00:00').localeCompare(b.start_time || '00:00'))
    );
    return map;
  }, [bookings]);

  const gcalByDate = useMemo(() => {
    const map = new Map<string, GoogleCalendarEventItem[]>();
    externalGcalEvents.forEach((ev) => {
      if (!ev.startDate) return;
      const list = map.get(ev.startDate) || [];
      list.push(ev);
      map.set(ev.startDate, list);
    });
    return map;
  }, [externalGcalEvents]);

  const selectedDayBookings = bookingsByDate.get(selectedDate) || [];
  const selectedDayGcalEvents = gcalByDate.get(selectedDate) || [];

  const syncableMonthBookings = useMemo(
    () => monthBookings.filter((b) => b.status !== 'Dibatalkan'),
    [monthBookings]
  );

  const ensureToken = async (): Promise<string | null> => {
    if (calendarAccessToken) return calendarAccessToken;
    const newToken = await connectGoogleCalendar();
    return newToken;
  };

  const executePendingAction = async () => {
    if (!pendingAction) return;
    setExecutingAction(true);

    try {
      const token = await ensureToken();
      if (!token) {
        showToast('Hubungkan akun Google Calendar terlebih dahulu untuk melanjutkan.', 'info');
        setExecutingAction(false);
        return;
      }

      if (pendingAction.type === 'upsert') {
        const b = pendingAction.booking;
        const result = await upsertBookingCalendarEvent(token, {
          booking: b,
          client: b.client,
          region: b.region,
          service: b.service,
          assignments: b.assignments,
        });
        await updateDocument('bookings', b.id, {
          google_calendar_event_id: result.id,
          google_calendar_html_link: result.htmlLink,
        });
        await logActivity({
          userId: user?.uid,
          userName: user?.full_name || 'Admin',
          action: `Menyinkronkan booking ${b.booking_code} ke Google Calendar`,
          module: 'Monthly Planner Booking',
          entityId: b.id,
        });
        showToast(`Booking ${b.booking_code} tersinkron ke Google Calendar.`, 'success');
      } else if (pendingAction.type === 'delete') {
        const b = pendingAction.booking;
        if (b.google_calendar_event_id) {
          await deleteBookingCalendarEvent(token, b.google_calendar_event_id);
        }
        await updateDocument('bookings', b.id, {
          google_calendar_event_id: '',
          google_calendar_html_link: '',
        });
        await logActivity({
          userId: user?.uid,
          userName: user?.full_name || 'Admin',
          action: `Menghapus acara Google Calendar untuk booking ${b.booking_code}`,
          module: 'Monthly Planner Booking',
          entityId: b.id,
        });
        showToast(`Acara ${b.booking_code} dihapus dari Google Calendar.`, 'success');
      } else if (pendingAction.type === 'bulk') {
        let successCount = 0;
        for (const b of pendingAction.bookings) {
          const result = await upsertBookingCalendarEvent(token, {
            booking: b,
            client: b.client,
            region: b.region,
            service: b.service,
            assignments: b.assignments,
          });
          await updateDocument('bookings', b.id, {
            google_calendar_event_id: result.id,
            google_calendar_html_link: result.htmlLink,
          });
          successCount++;
        }
        await logActivity({
          userId: user?.uid,
          userName: user?.full_name || 'Admin',
          action: `Menyinkronkan ${successCount} booking bulan ${MONTH_NAMES_ID[currentMonth]} ${currentYear} ke Google Calendar`,
          module: 'Monthly Planner Booking',
        });
        showToast(`${successCount} booking berhasil disinkronkan ke Google Calendar.`, 'success');
      }

      setPendingAction(null);
      await Promise.all([onRefreshBookings(), loadGcalEvents(token, currentYear, currentMonth)]);
    } catch (err: any) {
      if (err?.message === 'CALENDAR_UNAUTHORIZED') {
        clearCalendarToken();
        showToast('Sesi Google Calendar kedaluwarsa. Silakan hubungkan ulang dan coba lagi.', 'error');
      } else {
        showToast(err?.message || 'Gagal memproses sinkronisasi Google Calendar.', 'error');
      }
    } finally {
      setExecutingAction(false);
    }
  };

  const monthStats = useMemo(() => {
    const activeCount = monthBookings.filter(
      (b) => b.status === 'Terjadwal' || b.status === 'Sedang Berlangsung'
    ).length;
    const doneCount = monthBookings.filter((b) => b.status === 'Selesai').length;
    const syncedCount = monthBookings.filter((b) => Boolean(b.google_calendar_event_id)).length;
    return {
      total: monthBookings.length,
      activeCount,
      doneCount,
      syncedCount,
    };
  }, [monthBookings]);

  return (
    <div className="space-y-4">
      {/* Bar Integrasi Google Calendar */}
      <div className="bg-white border border-dc-border rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              calendarAccessToken
                ? 'bg-[#e7f6f0] text-dc-success'
                : 'bg-dc-blue-light text-dc-blue-strong'
            }`}
          >
            <CalendarIcon className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-dc-text flex flex-wrap items-center gap-2">
              <span>Integrasi Google Calendar</span>
              {calendarAccessToken ? (
                <span className="text-[11px] font-medium text-dc-success">· Terhubung</span>
              ) : (
                <span className="text-[11px] font-medium text-dc-text-muted">· Belum Terhubung</span>
              )}
            </div>
            <p className="text-xs text-dc-text-muted mt-0.5">
              {calendarAccessToken
                ? 'Agenda Google Calendar Anda tampil bersama jadwal booking dan siap disinkronkan.'
                : 'Hubungkan akun Google untuk melihat agenda Google Calendar dan menyinkronkan jadwal booking.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!calendarAccessToken ? (
            <button
              type="button"
              onClick={handleConnectCalendar}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dc-border bg-white hover:bg-dc-surface text-xs font-semibold text-dc-text transition-colors shadow-2xs"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              Hubungkan Google Calendar
            </button>
          ) : (
            <>
              <label className="inline-flex items-center gap-1.5 text-xs text-dc-text px-2.5 py-1.5 rounded-lg border border-dc-border bg-dc-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={showGcalEvents}
                  onChange={(e) => setShowGcalEvents(e.target.checked)}
                  className="rounded border-dc-border"
                />
                <span>Tampilkan Agenda GCal</span>
              </label>
              <Button
                size="sm"
                variant="outline"
                loading={gcalLoading}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => loadGcalEvents(calendarAccessToken, currentYear, currentMonth)}
              >
                Muat Ulang
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<UploadCloud className="w-3.5 h-3.5" />}
                disabled={syncableMonthBookings.length === 0}
                onClick={() => setPendingAction({ type: 'bulk', bookings: syncableMonthBookings })}
              >
                Sinkronkan Bulan Ini ({syncableMonthBookings.length})
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Ringkasan Bulanan + Navigasi Bulan */}
      <div className="bg-white border border-dc-border rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            icon={<ChevronLeft className="w-4 h-4" />}
            onClick={handlePrevMonth}
            aria-label="Bulan sebelumnya"
          />
          <div className="min-w-[165px] text-center">
            <span className="text-sm font-bold text-dc-text">
              {MONTH_NAMES_ID[currentMonth]} {currentYear}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            icon={<ChevronRight className="w-4 h-4" />}
            onClick={handleNextMonth}
            aria-label="Bulan berikutnya"
          />
          <Button size="sm" variant="ghost" onClick={handleJumpToday}>
            Hari Ini
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-dc-text-muted tabular-nums">
          <span>
            Total Booking: <strong className="text-dc-text">{monthStats.total}</strong>
          </span>
          <span>
            Terjadwal/Aktif: <strong className="text-[#a84673]">{monthStats.activeCount}</strong>
          </span>
          <span>
            Selesai: <strong className="text-dc-success">{monthStats.doneCount}</strong>
          </span>
          <span>
            Tersinkron GCal: <strong className="text-dc-blue-strong">{monthStats.syncedCount}</strong>
          </span>
        </div>
      </div>

      {/* Grid Kalender Bulanan + Panel Detail Harian */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
        {/* Kalender 7 Kolom */}
        <div className="xl:col-span-2 bg-white border border-dc-border rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-dc-border bg-dc-surface">
            {DAY_NAMES.map((dayName) => (
              <div
                key={dayName}
                className="py-2 text-center text-[11px] font-semibold text-dc-text-muted uppercase tracking-wide"
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-dc-border">
            {calendarCells.map((cell) => {
              const dayBookings = bookingsByDate.get(cell.dateISO) || [];
              const dayGcal = showGcalEvents ? gcalByDate.get(cell.dateISO) || [] : [];
              const isToday = cell.dateISO === today;
              const isSelected = cell.dateISO === selectedDate;

              const combinedCount = dayBookings.length + dayGcal.length;
              const visibleBookings = dayBookings.slice(0, 2);
              const remainingBookingSlots = Math.max(0, 3 - visibleBookings.length);
              const visibleGcal = dayGcal.slice(0, remainingBookingSlots);
              const overflowCount =
                combinedCount - visibleBookings.length - visibleGcal.length;

              return (
                <div
                  key={cell.dateISO}
                  onClick={() => setSelectedDate(cell.dateISO)}
                  className={`min-h-[96px] sm:min-h-[112px] p-1.5 cursor-pointer transition-colors flex flex-col ${
                    !cell.isCurrentMonth ? 'bg-dc-surface/60 text-dc-text-muted' : 'bg-white'
                  } ${
                    isSelected
                      ? 'ring-2 ring-inset ring-dc-blue-strong bg-dc-blue-light/15'
                      : 'hover:bg-dc-surface/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'bg-dc-pink-strong text-white'
                          : cell.isCurrentMonth
                          ? 'text-dc-text'
                          : 'text-dc-text-muted'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayBookings.length > 0 && (
                      <span className="text-[10px] font-mono font-semibold text-[#a84673] bg-dc-pink-light px-1.5 py-0.5 rounded tabular-nums">
                        {dayBookings.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 flex-1 overflow-hidden">
                    {visibleBookings.map((b) => (
                      <div
                        key={b.id}
                        className={`px-1.5 py-0.5 rounded border text-[10px] leading-tight truncate flex items-center justify-between gap-1 ${getChipStyle(
                          b.status
                        )}`}
                        title={`${b.booking_code} · ${b.client?.full_name || 'Klien'} (${b.start_time || '-'})`}
                      >
                        <span className="truncate font-medium">
                          <span className="font-mono">{b.start_time?.slice(0, 5) || ''}</span>{' '}
                          {b.client?.full_name || b.booking_code}
                        </span>
                        {b.google_calendar_event_id && (
                          <CheckCircle2 className="w-2.5 h-2.5 shrink-0 text-dc-success" />
                        )}
                      </div>
                    ))}

                    {visibleGcal.map((ev) => (
                      <div
                        key={ev.id}
                        className="px-1.5 py-0.5 rounded border border-dc-border bg-dc-surface text-[10px] text-dc-text-muted leading-tight truncate"
                        title={`Google Calendar: ${ev.summary}`}
                      >
                        {ev.startTime ? `${ev.startTime} ` : ''}
                        {ev.summary}
                      </div>
                    ))}

                    {overflowCount > 0 && (
                      <div className="text-[10px] font-medium text-dc-blue-strong px-1 tabular-nums">
                        +{overflowCount} lainnya
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Panel Detail Agenda Tanggal Terpilih */}
        <div className="bg-white border border-dc-border rounded-xl p-4 space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-dc-border">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-dc-text-muted">
                Agenda Tanggal Dipilih
              </div>
              <h3 className="text-sm font-bold text-dc-text mt-0.5">
                {formatLongDateID(selectedDate)}
              </h3>
            </div>
            <Button
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => onCreateBookingForDate(selectedDate)}
            >
              Booking
            </Button>
          </div>

          {/* Daftar Booking Pada Tanggal Terpilih */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-dc-text flex items-center justify-between">
              <span>Jadwal Booking ({selectedDayBookings.length})</span>
            </div>

            {selectedDayBookings.length === 0 ? (
              <div className="p-4 rounded-xl bg-dc-surface border border-dashed border-dc-border text-center text-xs text-dc-text-muted">
                Belum ada booking pada tanggal ini.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
                {selectedDayBookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-dc-border bg-dc-surface/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-dc-text">
                        {b.booking_code}
                      </span>
                      <StatusLabel label={b.status} tone={getBookingStatusTone(b.status)} />
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-dc-text">
                        {b.client?.full_name || 'Klien'}
                      </div>
                      <div className="text-[11px] text-dc-text-muted">
                        {b.service?.name || '-'} · {b.region?.name || '-'}
                      </div>
                    </div>

                    <div className="text-[11px] text-dc-text-muted space-y-0.5">
                      <div className="flex items-center gap-1.5 font-mono tabular-nums">
                        <Clock className="w-3 h-3 text-dc-blue-strong shrink-0" />
                        <span>
                          {b.start_time?.slice(0, 5) || '08:00'} – {b.end_time?.slice(0, 5) || '-'}{' '}
                          ({b.duration_hours || 0}j)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 text-dc-pink-strong shrink-0" />
                        <span className="truncate">{b.service_location}</span>
                      </div>
                    </div>

                    <div className="text-[11px] text-dc-text-muted">
                      Pelaksana:{' '}
                      <span className="text-dc-text font-medium">
                        {b.assignments
                          ?.map((a) => a.team_member?.full_name)
                          .filter(Boolean)
                          .join(', ') || 'Belum ditugaskan'}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-dc-border flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Eye className="w-3 h-3" />}
                          onClick={() => onViewBooking(b)}
                        >
                          Detail
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Edit2 className="w-3 h-3" />}
                          onClick={() => onEditBooking(b)}
                        >
                          Edit
                        </Button>
                      </div>

                      <div className="flex items-center gap-1">
                        {b.google_calendar_event_id ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              icon={<RefreshCw className="w-3 h-3" />}
                              onClick={() => setPendingAction({ type: 'upsert', booking: b })}
                              title="Perbarui acara di Google Calendar"
                            >
                              Update GCal
                            </Button>
                            {b.google_calendar_html_link && (
                              <a
                                href={b.google_calendar_html_link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg border border-dc-border text-dc-blue-strong hover:bg-dc-blue-light"
                                title="Buka di Google Calendar"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              onClick={() => setPendingAction({ type: 'delete', booking: b })}
                              className="p-1.5 rounded-lg text-dc-danger hover:bg-[#fbecee]"
                              title="Hapus acara dari Google Calendar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<CalendarIcon className="w-3 h-3" />}
                            onClick={() => setPendingAction({ type: 'upsert', booking: b })}
                          >
                            Sync GCal
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Agenda Google Calendar Eksternal Pada Tanggal Terpilih */}
          {calendarAccessToken && showGcalEvents && (
            <div className="pt-3 border-t border-dc-border space-y-2">
              <div className="text-xs font-semibold text-dc-text">
                Agenda Google Calendar Lainnya ({selectedDayGcalEvents.length})
              </div>
              {selectedDayGcalEvents.length === 0 ? (
                <p className="text-[11px] text-dc-text-muted">
                  Tidak ada agenda Google Calendar lain di tanggal {formatDate(selectedDate)}.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedDayGcalEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-2.5 rounded-lg border border-dc-border bg-dc-surface text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-dc-text truncate">{ev.summary}</span>
                        {ev.htmlLink && (
                          <a
                            href={ev.htmlLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-dc-blue-strong hover:underline shrink-0"
                            title="Buka di Google Calendar"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <div className="text-[11px] text-dc-text-muted font-mono tabular-nums">
                        {ev.isAllDay
                          ? 'Sepanjang hari'
                          : `${ev.startTime || '-'} – ${ev.endTime || '-'}`}
                      </div>
                      {ev.location && (
                        <div className="text-[11px] text-dc-text-muted truncate">{ev.location}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal Konfirmasi Eksplisit Sebelum Mutasi Google Calendar */}
      <Modal
        open={Boolean(pendingAction)}
        onClose={() => !executingAction && setPendingAction(null)}
        title={
          pendingAction?.type === 'delete'
            ? 'Hapus Acara dari Google Calendar'
            : pendingAction?.type === 'bulk'
            ? 'Sinkronkan Booking Bulan Ini'
            : 'Sinkronkan Booking ke Google Calendar'
        }
        maxWidth="sm"
      >
        {pendingAction && (
          <div className="space-y-4">
            {pendingAction.type === 'upsert' && (
              <p className="text-xs text-dc-text-muted leading-relaxed">
                {pendingAction.booking.google_calendar_event_id ? (
                  <>
                    Perbarui jadwal acara booking{' '}
                    <strong className="text-dc-text">{pendingAction.booking.booking_code}</strong> (
                    {pendingAction.booking.client?.full_name || 'Klien'} ·{' '}
                    {formatDate(pendingAction.booking.execution_date)}) di{' '}
                    <strong className="text-dc-text">Google Calendar</strong> Anda?
                  </>
                ) : (
                  <>
                    Tambahkan jadwal booking{' '}
                    <strong className="text-dc-text">{pendingAction.booking.booking_code}</strong> (
                    {pendingAction.booking.client?.full_name || 'Klien'} ·{' '}
                    {formatDate(pendingAction.booking.execution_date)}) ke{' '}
                    <strong className="text-dc-text">Google Calendar</strong> Anda?
                  </>
                )}
              </p>
            )}

            {pendingAction.type === 'delete' && (
              <p className="text-xs text-dc-text-muted leading-relaxed">
                Hapus acara untuk booking{' '}
                <strong className="text-dc-text">{pendingAction.booking.booking_code}</strong> dari{' '}
                <strong className="text-dc-text">Google Calendar</strong> Anda? Data booking di
                Dampingcare System tetap tersimpan.
              </p>
            )}

            {pendingAction.type === 'bulk' && (
              <div className="space-y-2 text-xs text-dc-text-muted leading-relaxed">
                <p>
                  Anda akan menambahkan atau memperbarui{' '}
                  <strong className="text-dc-text">{pendingAction.bookings.length} booking aktif</strong>{' '}
                  pada bulan{' '}
                  <strong className="text-dc-text">
                    {MONTH_NAMES_ID[currentMonth]} {currentYear}
                  </strong>{' '}
                  ke Google Calendar Anda:
                </p>
                <div className="max-h-36 overflow-y-auto bg-dc-surface border border-dc-border rounded-lg p-2.5 space-y-1">
                  {pendingAction.bookings.map((b) => (
                    <div key={b.id} className="text-[11px] flex justify-between gap-2">
                      <span className="font-mono font-semibold text-dc-text">{b.booking_code}</span>
                      <span className="truncate">{b.client?.full_name || 'Klien'}</span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatDate(b.execution_date)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                disabled={executingAction}
                onClick={() => setPendingAction(null)}
              >
                Batal
              </Button>
              <Button
                variant={pendingAction.type === 'delete' ? 'danger' : 'primary'}
                loading={executingAction}
                onClick={executePendingAction}
              >
                {pendingAction.type === 'delete' ? 'Ya, Hapus dari GCal' : 'Ya, Sinkronkan'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
