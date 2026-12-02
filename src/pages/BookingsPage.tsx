import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Calendar as CalIcon, Table, Download, UserPlus, Edit2, Eye, FileDown, Search, X } from 'lucide-react';
import {
  Booking, BookingAssignment, BookingStatus, Client, PaymentStatus, Region, ServiceItem, TeamMember,
} from '../types/database';
import {
  createDocument, ensureInitialRegions, listCollection, updateDocument,
} from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { StatusLabel, getBookingStatusTone } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { formatCurrency, formatDate, todayISO } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { createNotification, logActivity } from '../services/activityService';
import { exportToExcel, exportToPdf } from '../lib/export';
import { MonthlyBookingPlanner } from '../components/bookings/MonthlyBookingPlanner';

const BOOKING_STATUSES: BookingStatus[] = [
  'Permintaan Masuk',
  'Menunggu Konfirmasi',
  'Menunggu Pembayaran',
  'Menunggu Pelaksana',
  'Terjadwal',
  'Sedang Berlangsung',
  'Selesai',
  'Dibatalkan',
];

const QUICK_SERVICE_CATEGORIES = [
  'Pendampingan pasien di rumah sakit',
  'Pendampingan pasien di rumah',
  'Pendampingan di kost',
  'Pendampingan bayi dan anak',
  'Pendampingan lansia',
  'Personal Care & Hygiene',
  'Pendampingan kontrol',
  'Pendampingan IGD',
  'Pendampingan tindakan',
  'Pendampingan persalinan',
  'Layanan tambahan',
];

interface EnrichedBooking extends Booking {
  client?: Client;
  region?: Region;
  service?: ServiceItem;
  assignments?: Array<BookingAssignment & { team_member?: TeamMember }>;
}

function generateBookingCode(existingCount: number) {
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  return `DC-${ym}-${String(existingCount + 1).padStart(4, '0')}`;
}

function computeEndTime(startTime: string, durationHours: number): string {
  const [hh, mm] = (startTime || '08:00').split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return '12:00';
  const totalMins = hh * 60 + mm + Math.round(Math.max(0, Number(durationHours || 0)) * 60);
  const eh = Math.floor((totalMins % (24 * 60)) / 60);
  const em = totalMins % 60;
  return `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
}

export const BookingsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [bookings, setBookings] = useState<EnrichedBooking[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [allServices, setAllServices] = useState<ServiceItem[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'calendar'>('table');

  const [filterRegion, setFilterRegion] = useState('');
  const [filterService, setFilterService] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDate, setFilterDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedBooking | null>(null);
  const [detailBooking, setDetailBooking] = useState<EnrichedBooking | null>(null);
  const [assignModal, setAssignModal] = useState<EnrichedBooking | null>(null);
  const [selectedExecutor, setSelectedExecutor] = useState('');
  const [executorFee, setExecutorFee] = useState('0');

  // Pencarian & Quick-Add Klien / Layanan di dalam modal Booking
  const [clientSearch, setClientSearch] = useState('');
  const [quickClientOpen, setQuickClientOpen] = useState(false);
  const [quickClientSaving, setQuickClientSaving] = useState(false);
  const [quickClientForm, setQuickClientForm] = useState({
    full_name: '',
    whatsapp: '',
    region_id: '',
  });

  const [quickServiceOpen, setQuickServiceOpen] = useState(false);
  const [quickServiceSaving, setQuickServiceSaving] = useState(false);
  const [quickServiceForm, setQuickServiceForm] = useState({
    name: '',
    category: QUICK_SERVICE_CATEGORIES[0],
    duration_hours: 4,
    base_rate: 0,
  });

  const [form, setForm] = useState({
    client_id: '',
    region_id: '',
    service_id: '',
    service_location: '',
    execution_date: todayISO(),
    start_time: '08:00',
    end_time: '12:00',
    duration_hours: 4,
    service_fee: 0,
    transport_fee: 0,
    payment_status: 'belum_bayar' as PaymentStatus,
    status: 'Permintaan Masuk' as BookingStatus,
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    await ensureInitialRegions();
    const [rawBookings, rawAssign, cList, rList, sList, tList] = await Promise.all([
      listCollection<Booking>('bookings'),
      listCollection<BookingAssignment>('booking_assignments'),
      listCollection<Client>('clients', 'full_name', false),
      listCollection<Region>('regions', 'name', false),
      listCollection<ServiceItem>('services', 'name', false),
      listCollection<TeamMember>('team_members', 'full_name', false),
    ]);

    const cMap = new Map(cList.map((c) => [c.id, c]));
    const rMap = new Map(rList.map((r) => [r.id, r]));
    const sMap = new Map(sList.map((s) => [s.id, s]));
    const tMap = new Map(tList.map((t) => [t.id, t]));

    const enriched: EnrichedBooking[] = rawBookings.map((b) => ({
      ...b,
      client: cMap.get(b.client_id),
      region: rMap.get(b.region_id),
      service: sMap.get(b.service_id),
      assignments: rawAssign
        .filter((a) => a.booking_id === b.id)
        .map((a) => ({ ...a, team_member: tMap.get(a.team_member_id) })),
    }));

    setBookings(enriched);
    setClients(cList);
    setRegions(rList.filter((r) => r.status === 'aktif'));
    setAllServices(sList);
    setTeam(tList.filter((t) => t.membership_status === 'aktif'));
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const services = useMemo(
    () => allServices.filter((s) => s.is_active !== false || s.id === form.service_id),
    [allServices, form.service_id]
  );

  const regionNameMap = useMemo(
    () => new Map(regions.map((r) => [r.id, r.name])),
    [regions]
  );

  const filteredModalClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return clients.filter((c) => {
      if (c.id === form.client_id) return true;
      if (!q) return true;
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.whatsapp.toLowerCase().includes(q)
      );
    });
  }, [clients, clientSearch, form.client_id]);

  const { regionServices, otherServices } = useMemo(() => {
    if (!form.region_id) {
      return { regionServices: services, otherServices: [] as ServiceItem[] };
    }
    const matching: ServiceItem[] = [];
    const others: ServiceItem[] = [];
    services.forEach((s) => {
      if (!s.available_region_ids?.length || s.available_region_ids.includes(form.region_id)) {
        matching.push(s);
      } else {
        others.push(s);
      }
    });
    return { regionServices: matching, otherServices: others };
  }, [services, form.region_id]);

  const handleClientChange = (clientId: string) => {
    const cli = clients.find((c) => c.id === clientId);
    setForm((prev) => ({
      ...prev,
      client_id: clientId,
      region_id:
        !prev.region_id && cli?.region_id && regions.some((r) => r.id === cli.region_id)
          ? cli.region_id
          : prev.region_id,
    }));
  };

  const handleServiceChange = (serviceId: string) => {
    const srv = allServices.find((s) => s.id === serviceId);
    setForm((prev) => {
      const nextDuration = srv ? Number(srv.duration_hours) : prev.duration_hours;
      return {
        ...prev,
        service_id: serviceId,
        duration_hours: nextDuration,
        service_fee: srv ? Number(srv.base_rate) : prev.service_fee,
        end_time: computeEndTime(prev.start_time, nextDuration),
      };
    });
  };

  const handleQuickAddClient = async () => {
    const name = quickClientForm.full_name.trim();
    const wa = quickClientForm.whatsapp.trim();
    if (name.length < 2 || wa.length < 6) {
      return showToast('Nama klien (min. 2 huruf) dan nomor WhatsApp (min. 6 digit) wajib diisi.', 'error');
    }
    setQuickClientSaving(true);
    try {
      const chosenRegion = quickClientForm.region_id || form.region_id || '';
      const newId = await createDocument('clients', {
        full_name: name,
        whatsapp: wa,
        region_id: chosenRegion,
        registered_at: todayISO(),
      });
      const newClient: Client = {
        id: newId,
        full_name: name,
        whatsapp: wa,
        region_id: chosenRegion,
        registered_at: todayISO(),
      };
      setClients((prev) =>
        [...prev, newClient].sort((a, b) => a.full_name.localeCompare(b.full_name))
      );
      setForm((prev) => ({
        ...prev,
        client_id: newId,
        region_id: prev.region_id || chosenRegion,
      }));
      setClientSearch('');
      setQuickClientForm({ full_name: '', whatsapp: '', region_id: '' });
      setQuickClientOpen(false);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Mendaftarkan klien baru ${name} dari form Booking`,
        module: 'Data Klien',
        entityId: newId,
      });
      showToast(`Klien "${name}" ditambahkan dan dipilih.`, 'success');
    } finally {
      setQuickClientSaving(false);
    }
  };

  const handleQuickAddService = async () => {
    const name = quickServiceForm.name.trim();
    if (name.length < 2) {
      return showToast('Nama layanan wajib diisi (min. 2 huruf).', 'error');
    }
    setQuickServiceSaving(true);
    try {
      const regionIds = regions.map((r) => r.id);
      const duration = Math.max(0, Number(quickServiceForm.duration_hours || 0));
      const rate = Math.max(0, Number(quickServiceForm.base_rate || 0));
      const newId = await createDocument('services', {
        name,
        category: quickServiceForm.category,
        duration_hours: duration,
        base_rate: rate,
        available_region_ids: regionIds,
        is_active: true,
      });
      const newService: ServiceItem = {
        id: newId,
        name,
        category: quickServiceForm.category,
        duration_hours: duration,
        base_rate: rate,
        available_region_ids: regionIds,
        is_active: true,
      };
      setAllServices((prev) =>
        [...prev, newService].sort((a, b) => a.name.localeCompare(b.name))
      );
      setForm((prev) => ({
        ...prev,
        service_id: newId,
        duration_hours: duration,
        service_fee: rate,
        end_time: computeEndTime(prev.start_time, duration),
      }));
      setQuickServiceForm({
        name: '',
        category: QUICK_SERVICE_CATEGORIES[0],
        duration_hours: 4,
        base_rate: 0,
      });
      setQuickServiceOpen(false);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Menambahkan layanan baru ${name} dari form Booking`,
        module: 'Manajemen Layanan',
        entityId: newId,
      });
      showToast(`Layanan "${name}" ditambahkan dan dipilih.`, 'success');
    } finally {
      setQuickServiceSaving(false);
    }
  };

  const openCreate = (dateOverride?: string) => {
    setEditing(null);
    setClientSearch('');
    setQuickClientOpen(false);
    setQuickServiceOpen(false);
    setForm({
      client_id: '',
      region_id: '',
      service_id: '',
      service_location: '',
      execution_date: dateOverride || todayISO(),
      start_time: '08:00',
      end_time: '12:00',
      duration_hours: 4,
      service_fee: 0,
      transport_fee: 0,
      payment_status: 'belum_bayar',
      status: 'Permintaan Masuk',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (b: EnrichedBooking) => {
    setEditing(b);
    setClientSearch('');
    setQuickClientOpen(false);
    setQuickServiceOpen(false);
    setForm({
      client_id: b.client_id,
      region_id: b.region_id,
      service_id: b.service_id,
      service_location: b.service_location,
      execution_date: b.execution_date,
      start_time: b.start_time || '08:00',
      end_time: b.end_time || '12:00',
      duration_hours: Number(b.duration_hours || 4),
      service_fee: Number(b.service_fee || 0),
      transport_fee: Number(b.transport_fee || 0),
      payment_status: b.payment_status || 'belum_bayar',
      status: b.status,
      notes: b.notes || '',
    });
    setModalOpen(true);
  };

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.client_id || !form.region_id || !form.service_id || !form.execution_date) {
      return showToast('Lengkapi pilihan klien, wilayah, layanan, dan tanggal pelaksanaan.', 'error');
    }
    if (form.service_location.trim().length < 2) {
      return showToast('Lokasi layanan wajib diisi (minimal 2 karakter).', 'error');
    }

    const totalFee = Number(form.service_fee || 0) + Number(form.transport_fee || 0);

    if (editing) {
      await updateDocument('bookings', editing.id, {
        ...form,
        total_fee: totalFee,
      });
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Memperbarui booking ${editing.booking_code}`,
        module: 'Booking & Penjadwalan',
        entityId: editing.id,
      });
      showToast(`Booking ${editing.booking_code} diperbarui.`, 'success');
    } else {
      const bookingCode = generateBookingCode(bookings.length);
      const newId = await createDocument('bookings', {
        ...form,
        booking_code: bookingCode,
        request_date: todayISO(),
        total_fee: totalFee,
        created_by: user?.uid || '',
      });
      await Promise.all([
        logActivity({
          userId: user?.uid,
          userName: user?.full_name || 'Admin',
          action: `Membuat booking baru ${bookingCode}`,
          module: 'Booking & Penjadwalan',
          entityId: newId,
        }),
        createNotification({
          title: 'Booking Baru Masuk',
          message: `Booking ${bookingCode} dijadwalkan untuk ${formatDate(form.execution_date)}.`,
          type: 'booking',
          relatedEntity: 'bookings',
          relatedId: newId,
        }),
      ]);
      showToast(`Booking ${bookingCode} berhasil dibuat.`, 'success');
    }

    setModalOpen(false);
    loadData();
  };

  const handleStatusChange = async (booking: EnrichedBooking, newStatus: BookingStatus) => {
    await updateDocument('bookings', booking.id, { status: newStatus });

    if (newStatus === 'Selesai' && Number(booking.total_fee || 0) > 0) {
      const txs = await listCollection<any>('transactions');
      const alreadyRecorded = txs.some((t) => t.booking_id === booking.id && t.type === 'pemasukan');
      if (!alreadyRecorded) {
        await createDocument('transactions', {
          type: 'pemasukan',
          category: 'Pembayaran layanan',
          transaction_date: booking.execution_date,
          amount: Number(booking.total_fee || 0),
          payment_method: booking.payment_status === 'lunas' ? 'Lunas' : 'Tagihan Layanan',
          booking_id: booking.id,
          region_id: booking.region_id,
          description: `Pemasukan layanan ${booking.booking_code}`,
          created_by: user?.uid || '',
        });
      }
    }

    await Promise.all([
      logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Mengubah status ${booking.booking_code} menjadi ${newStatus}`,
        module: 'Booking & Penjadwalan',
        entityId: booking.id,
      }),
      createNotification({
        title: `Status Booking ${booking.booking_code}`,
        message: `Status diperbarui menjadi ${newStatus}.`,
        type: 'booking',
        relatedEntity: 'bookings',
        relatedId: booking.id,
      }),
    ]);

    showToast('Status booking diperbarui.', 'success');
    loadData();
  };

  const handleAssignExecutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal || !selectedExecutor) return;

    await createDocument('booking_assignments', {
      booking_id: assignModal.id,
      team_member_id: selectedExecutor,
      role_in_task: 'Pelaksana Utama',
      assignment_status: 'ditugaskan',
      executor_fee: Number(executorFee || 0),
    });

    await updateDocument('bookings', assignModal.id, { status: 'Terjadwal' });
    await updateDocument('team_members', selectedExecutor, { availability: 'bertugas' });
    showToast('Pelaksana ditugaskan & status menjadi Terjadwal.', 'success');
    setAssignModal(null);
    setSelectedExecutor('');
    setExecutorFee('0');
    loadData();
  };

  const filtered = bookings.filter((b) => {
    if (filterRegion && b.region_id !== filterRegion) return false;
    if (filterService && b.service_id !== filterService) return false;
    if (filterStatus && b.status !== filterStatus) return false;
    if (filterDate && b.execution_date !== filterDate) return false;
    return true;
  });

  const handleExportExcel = () => {
    exportToExcel(
      'booking-dampingcare.xlsx',
      'Booking',
      filtered.map((b) => ({
        Kode: b.booking_code,
        Tanggal: b.execution_date,
        Klien: b.client?.full_name || '-',
        WhatsApp: b.client?.whatsapp || '-',
        Wilayah: b.region?.name || '-',
        Layanan: b.service?.name || '-',
        Lokasi: b.service_location,
        Jam: `${b.start_time || '-'}-${b.end_time || '-'}`,
        TotalBiaya: b.total_fee || 0,
        Pembayaran: b.payment_status || 'belum_bayar',
        Status: b.status,
      }))
    );
  };

  const handleExportPdf = () => {
    exportToPdf(
      'booking-dampingcare.pdf',
      'Laporan Booking & Penjadwalan',
      `Total ${filtered.length} booking · Dicetak pada ${formatDate(todayISO())}`,
      ['ID Booking', 'Tanggal', 'Klien', 'Wilayah', 'Layanan', 'Total Biaya', 'Status'],
      filtered.map((b) => [
        b.booking_code,
        formatDate(b.execution_date),
        b.client?.full_name || '-',
        b.region?.name || '-',
        b.service?.name || '-',
        formatCurrency(b.total_fee),
        b.status,
      ])
    );
  };

  const columns: Column<EnrichedBooking>[] = [
    { key: 'code', header: 'ID Booking', render: (b) => <span className="font-mono font-semibold text-dc-text">{b.booking_code}</span> },
    {
      key: 'client',
      header: 'Klien',
      render: (b) => (
        <div>
          <div className="font-medium text-dc-text">{b.client?.full_name || '-'}</div>
          <div className="text-xs text-dc-text-muted font-mono">{b.client?.whatsapp || '-'}</div>
        </div>
      ),
    },
    {
      key: 'service',
      header: 'Layanan & Wilayah',
      render: (b) => (
        <div>
          <div>{b.service?.name || '-'}</div>
          <div className="text-xs text-dc-text-muted">{b.region?.name || '-'} · {b.service_location}</div>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Jadwal',
      render: (b) => (
        <div>
          <div>{formatDate(b.execution_date)}</div>
          <div className="text-xs text-dc-text-muted font-mono">{b.start_time?.slice(0, 5)} - {b.end_time?.slice(0, 5)} ({b.duration_hours}j)</div>
        </div>
      ),
    },
    {
      key: 'executor',
      header: 'Pelaksana',
      render: (b) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <span className="text-xs">{b.assignments?.map((a) => a.team_member?.full_name).filter(Boolean).join(', ') || 'Belum ditugaskan'}</span>
          <button
            onClick={() => setAssignModal(b)}
            className="p-1.5 text-dc-blue-strong hover:bg-dc-blue-light rounded-md"
            title="Tugaskan Pelaksana"
          >
            <UserPlus className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Total Biaya',
      align: 'right',
      render: (b) => (
        <div>
          <div className="font-mono font-medium">{formatCurrency(b.total_fee)}</div>
          <div className="text-[11px] text-dc-text-muted uppercase">{b.payment_status || 'belum_bayar'}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => (
        <select
          value={b.status}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => handleStatusChange(b, e.target.value as BookingStatus)}
          className="text-xs border border-dc-border rounded-lg px-2 py-1.5 bg-white"
        >
          {BOOKING_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (b) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setDetailBooking(b)}>Detail</Button>
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEdit(b)}>Edit</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Booking &amp; Penjadwalan</h1>
          <p className="text-xs text-dc-text-muted">Terintegrasi dengan data klien, layanan, wilayah, pelaksana tim, dan pencatatan keuangan.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-white border border-dc-border rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-dc-pink-light text-[#a84673]'
                  : 'text-dc-text-muted hover:text-dc-text'
              }`}
            >
              <Table className="w-3.5 h-3.5" /> Tabel
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'calendar'
                  ? 'bg-dc-pink-light text-[#a84673]'
                  : 'text-dc-text-muted hover:text-dc-text'
              }`}
            >
              <CalIcon className="w-3.5 h-3.5" /> Monthly Planner
            </button>
          </div>
          <Button variant="outline" size="sm" icon={<Download className="w-3.5 h-3.5" />} onClick={handleExportExcel}>
            Excel
          </Button>
          <Button variant="outline" size="sm" icon={<FileDown className="w-3.5 h-3.5" />} onClick={handleExportPdf}>
            PDF
          </Button>
          <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => openCreate()}>
            Buat Booking
          </Button>
        </div>
      </div>

      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap gap-2.5">
        <select value={filterRegion} onChange={(e) => setFilterRegion(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Wilayah</option>
          {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select value={filterService} onChange={(e) => setFilterService(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Layanan</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Status</option>
          {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5" />
        {(filterRegion || filterService || filterStatus || filterDate) && (
          <Button size="sm" variant="ghost" onClick={() => { setFilterRegion(''); setFilterService(''); setFilterStatus(''); setFilterDate(''); }}>
            Reset Filter
          </Button>
        )}
      </div>

      {viewMode === 'table' ? (
        <DataTable data={filtered} columns={columns} loading={loading} keyExtractor={(b) => b.id} onRowClick={(b) => setDetailBooking(b)} />
      ) : (
        <MonthlyBookingPlanner
          bookings={filtered}
          onCreateBookingForDate={(dateISO) => openCreate(dateISO)}
          onEditBooking={(b) => openEdit(b)}
          onViewBooking={(b) => setDetailBooking(b)}
          onRefreshBookings={loadData}
        />
      )}

      {/* Modal Buat / Edit Booking */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Booking ${editing.booking_code}` : 'Buat Booking Baru'}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveBooking} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Pilihan Klien + Pencarian + Quick Add */}
            <div className="sm:col-span-2 bg-dc-surface/70 border border-dc-border rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-dc-text">Klien *</label>
                <button
                  type="button"
                  onClick={() => {
                    setQuickClientOpen((v) => !v);
                    setQuickClientForm((prev) => ({
                      ...prev,
                      region_id: prev.region_id || form.region_id,
                    }));
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-dc-pink-strong hover:underline"
                >
                  {quickClientOpen ? (
                    <>
                      <X className="w-3 h-3" /> Tutup Form Klien
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3" /> Klien Baru
                    </>
                  )}
                </button>
              </div>

              {!quickClientOpen ? (
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <div className="relative sm:col-span-2">
                    <Search className="w-3.5 h-3.5 text-dc-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                      placeholder="Cari nama / WA klien..."
                      className="w-full pl-8 pr-2.5 py-2 text-xs bg-white border border-dc-border rounded-lg focus:outline-none focus:border-dc-pink-strong"
                    />
                  </div>
                  <select
                    required
                    value={form.client_id}
                    onChange={(e) => handleClientChange(e.target.value)}
                    className="sm:col-span-3 w-full text-sm bg-white border border-dc-border rounded-lg px-3 py-2"
                  >
                    <option value="">
                      {clients.length === 0
                        ? 'Belum ada data klien — klik + Klien Baru'
                        : filteredModalClients.length === 0
                        ? 'Tidak ada klien sesuai pencarian'
                        : `Pilih Klien (${filteredModalClients.length})...`}
                    </option>
                    {filteredModalClients.map((c) => {
                      const regName = regionNameMap.get(c.region_id || '');
                      return (
                        <option key={c.id} value={c.id}>
                          {c.full_name} · {c.whatsapp}
                          {regName ? ` (${regName})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : (
                <div className="p-2.5 bg-white border border-dc-border rounded-lg space-y-2.5">
                  <div className="text-[11px] font-semibold text-dc-blue-strong">
                    Tambah Klien Baru Langsung
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Nama Lengkap Klien *"
                      value={quickClientForm.full_name}
                      onChange={(e) =>
                        setQuickClientForm({ ...quickClientForm, full_name: e.target.value })
                      }
                      className="text-xs border border-dc-border rounded-lg px-2.5 py-2"
                    />
                    <input
                      type="text"
                      placeholder="Nomor WhatsApp *"
                      value={quickClientForm.whatsapp}
                      onChange={(e) =>
                        setQuickClientForm({ ...quickClientForm, whatsapp: e.target.value })
                      }
                      className="text-xs border border-dc-border rounded-lg px-2.5 py-2"
                    />
                    <select
                      value={quickClientForm.region_id}
                      onChange={(e) =>
                        setQuickClientForm({ ...quickClientForm, region_id: e.target.value })
                      }
                      className="text-xs border border-dc-border rounded-lg px-2.5 py-2"
                    >
                      <option value="">Wilayah Klien...</option>
                      {regions.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setQuickClientOpen(false)}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      loading={quickClientSaving}
                      onClick={handleQuickAddClient}
                    >
                      Simpan &amp; Pilih Klien
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Wilayah *</label>
              <select
                required
                value={form.region_id}
                onChange={(e) => setForm({ ...form, region_id: e.target.value })}
                className="w-full text-sm border border-dc-border rounded-lg px-3 py-2"
              >
                <option value="">Pilih Wilayah...</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Lokasi Layanan *</label>
              <input
                required
                placeholder="Misal: Alamat Rumah Klien / Tempat Layanan"
                value={form.service_location}
                onChange={(e) => setForm({ ...form, service_location: e.target.value })}
                className="w-full text-sm border border-dc-border rounded-lg px-3 py-2"
              />
            </div>

            {/* Pilihan Layanan + Quick Add */}
            <div className="sm:col-span-2 bg-dc-surface/70 border border-dc-border rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-dc-text">Layanan *</label>
                <button
                  type="button"
                  onClick={() => setQuickServiceOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-dc-pink-strong hover:underline"
                >
                  {quickServiceOpen ? (
                    <>
                      <X className="w-3 h-3" /> Tutup Form Layanan
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3" /> Layanan Baru
                    </>
                  )}
                </button>
              </div>

              {!quickServiceOpen ? (
                <select
                  required
                  value={form.service_id}
                  onChange={(e) => handleServiceChange(e.target.value)}
                  className="w-full text-sm bg-white border border-dc-border rounded-lg px-3 py-2"
                >
                  <option value="">
                    {services.length === 0
                      ? 'Belum ada data layanan — klik + Layanan Baru'
                      : `Pilih Layanan (${services.length})...`}
                  </option>
                  {form.region_id && otherServices.length > 0 ? (
                    <>
                      {regionServices.length > 0 && (
                        <optgroup label={`Tersedia di ${regionNameMap.get(form.region_id) || 'Wilayah Dipilih'}`}>
                          {regionServices.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} — {s.duration_hours} jam · {formatCurrency(s.base_rate)}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Layanan Wilayah Lain">
                        {otherServices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} — {s.duration_hours} jam · {formatCurrency(s.base_rate)}
                          </option>
                        ))}
                      </optgroup>
                    </>
                  ) : (
                    services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — {s.duration_hours} jam · {formatCurrency(s.base_rate)}
                      </option>
                    ))
                  )}
                </select>
              ) : (
                <div className="p-2.5 bg-white border border-dc-border rounded-lg space-y-2.5">
                  <div className="text-[11px] font-semibold text-dc-blue-strong">
                    Tambah Layanan Baru Langsung
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Nama Layanan *"
                      value={quickServiceForm.name}
                      onChange={(e) =>
                        setQuickServiceForm({ ...quickServiceForm, name: e.target.value })
                      }
                      className="text-xs border border-dc-border rounded-lg px-2.5 py-2"
                    />
                    <select
                      value={quickServiceForm.category}
                      onChange={(e) =>
                        setQuickServiceForm({ ...quickServiceForm, category: e.target.value })
                      }
                      className="text-xs border border-dc-border rounded-lg px-2.5 py-2"
                    >
                      {QUICK_SERVICE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <div>
                      <label className="block text-[11px] text-dc-text-muted mb-0.5">
                        Durasi (Jam)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={quickServiceForm.duration_hours}
                        onChange={(e) =>
                          setQuickServiceForm({
                            ...quickServiceForm,
                            duration_hours: Number(e.target.value),
                          })
                        }
                        className="w-full text-xs border border-dc-border rounded-lg px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-dc-text-muted mb-0.5">
                        Tarif Resmi (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={quickServiceForm.base_rate}
                        onChange={(e) =>
                          setQuickServiceForm({
                            ...quickServiceForm,
                            base_rate: Number(e.target.value),
                          })
                        }
                        className="w-full text-xs border border-dc-border rounded-lg px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setQuickServiceOpen(false)}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      loading={quickServiceSaving}
                      onClick={handleQuickAddService}
                    >
                      Simpan &amp; Pilih Layanan
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Tanggal Pelaksanaan *</label>
              <input
                required
                type="date"
                value={form.execution_date}
                onChange={(e) => setForm({ ...form, execution_date: e.target.value })}
                className="w-full text-sm border border-dc-border rounded-lg px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Mulai</label>
                <input
                  type="time"
                  value={form.start_time}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      start_time: e.target.value,
                      end_time: computeEndTime(e.target.value, prev.duration_hours),
                    }))
                  }
                  className="w-full text-sm border border-dc-border rounded-lg px-2 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Selesai</label>
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                  className="w-full text-sm border border-dc-border rounded-lg px-2 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Durasi (j)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={form.duration_hours}
                  onChange={(e) => {
                    const dur = Number(e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      duration_hours: dur,
                      end_time: computeEndTime(prev.start_time, dur),
                    }));
                  }}
                  className="w-full text-sm border border-dc-border rounded-lg px-2 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Biaya Layanan (Rp)</label>
              <input type="number" min={0} value={form.service_fee} onChange={(e) => setForm({ ...form, service_fee: Number(e.target.value) })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Transportasi (Rp)</label>
              <input type="number" min={0} value={form.transport_fee} onChange={(e) => setForm({ ...form, transport_fee: Number(e.target.value) })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status Pembayaran</label>
              <select value={form.payment_status} onChange={(e) => setForm({ ...form, payment_status: e.target.value as PaymentStatus })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="belum_bayar">Belum Bayar</option>
                <option value="dp">DP</option>
                <option value="lunas">Lunas</option>
                <option value="refund">Refund</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status Booking</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as BookingStatus })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Catatan</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-dc-border">
            <span className="text-xs font-semibold text-dc-text tabular-nums">
              Total Biaya: {formatCurrency(Number(form.service_fee || 0) + Number(form.transport_fee || 0))}
            </span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
              <Button type="submit">Simpan Booking</Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal Detail Booking */}
      <Modal open={Boolean(detailBooking)} onClose={() => setDetailBooking(null)} title={`Detail Booking ${detailBooking?.booking_code || ''}`}>
        {detailBooking && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-dc-surface border border-dc-border">
              <div><span className="text-dc-text-muted block">Klien</span><span className="font-medium">{detailBooking.client?.full_name} ({detailBooking.client?.whatsapp})</span></div>
              <div><span className="text-dc-text-muted block">Wilayah &amp; Lokasi</span><span>{detailBooking.region?.name} · {detailBooking.service_location}</span></div>
              <div><span className="text-dc-text-muted block">Layanan</span><span>{detailBooking.service?.name}</span></div>
              <div><span className="text-dc-text-muted block">Jadwal</span><span>{formatDate(detailBooking.execution_date)} ({detailBooking.start_time} - {detailBooking.end_time})</span></div>
              <div><span className="text-dc-text-muted block">Total Biaya</span><span className="font-mono font-bold">{formatCurrency(detailBooking.total_fee)} ({detailBooking.payment_status})</span></div>
              <div><span className="text-dc-text-muted block">Status</span><StatusLabel label={detailBooking.status} tone={getBookingStatusTone(detailBooking.status)} /></div>
            </div>
            <div>
              <strong className="block text-dc-text mb-1">Pelaksana Ditugaskan</strong>
              {detailBooking.assignments?.length ? (
                detailBooking.assignments.map((a) => (
                  <div key={a.id} className="py-1 flex justify-between border-b border-dc-border">
                    <span>{a.team_member?.full_name} ({a.role_in_task})</span>
                    <span className="font-mono">{formatCurrency(a.executor_fee)}</span>
                  </div>
                ))
              ) : (
                <p className="text-dc-text-muted">Belum ada pelaksana ditugaskan.</p>
              )}
            </div>
            {detailBooking.notes && (
              <div><strong className="block text-dc-text mb-1">Catatan</strong><p className="text-dc-text-muted">{detailBooking.notes}</p></div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Penugasan Pelaksana */}
      <Modal open={Boolean(assignModal)} onClose={() => setAssignModal(null)} title={`Tugaskan Pelaksana — ${assignModal?.booking_code || ''}`} maxWidth="sm">
        <form onSubmit={handleAssignExecutor} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1">Anggota Tim Pelaksana *</label>
            <select required value={selectedExecutor} onChange={(e) => setSelectedExecutor(e.target.value)} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
              <option value="">Pilih Pelaksana...</option>
              {team.map((t) => (
                <option key={t.id} value={t.id}>{t.full_name} ({t.worker_type} · {t.availability})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Honor Pelaksana (Rp)</label>
            <input type="number" min={0} value={executorFee} onChange={(e) => setExecutorFee(e.target.value)} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAssignModal(null)}>Batal</Button>
            <Button type="submit">Tugaskan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
