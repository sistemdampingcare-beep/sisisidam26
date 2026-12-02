import React, { useEffect, useState } from 'react';
import { ClipboardEdit } from 'lucide-react';
import { Booking, BookingAssignment, Client, Region, ServiceItem, TeamMember } from '../types/database';
import { listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { StatusLabel, getBookingStatusTone } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDate } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { logActivity } from '../services/activityService';

export const OperationsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [assignments, setAssignments] = useState<BookingAssignment[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [regionFilter, setRegionFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [editReport, setEditReport] = useState<Booking | null>(null);
  const [reportForm, setReportForm] = useState({
    field_notes: '',
    operational_issue: '',
    service_evaluation: '',
  });

  const loadData = async () => {
    setLoading(true);
    const [bList, aList, tList, rList, cList, sList] = await Promise.all([
      listCollection<Booking>('bookings'),
      listCollection<BookingAssignment>('booking_assignments'),
      listCollection<TeamMember>('team_members', 'full_name', false),
      listCollection<Region>('regions', 'name', false),
      listCollection<Client>('clients'),
      listCollection<ServiceItem>('services'),
    ]);
    setBookings(bList);
    setAssignments(aList);
    setTeam(tList.filter((t) => t.membership_status === 'aktif'));
    setRegions(rList);
    setClients(cList);
    setServices(sList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const regionMap = new Map(regions.map((r) => [r.id, r.name]));
  const clientMap = new Map(clients.map((c) => [c.id, c.full_name]));
  const serviceMap = new Map(services.map((s) => [s.id, s.name]));
  const teamMap = new Map(team.map((t) => [t.id, t.full_name]));

  const filteredBookings = bookings.filter((b) => {
    if (regionFilter && b.region_id !== regionFilter) return false;
    if (dateFilter && b.execution_date !== dateFilter) return false;
    return b.status !== 'Dibatalkan';
  });

  const filteredTeam = team.filter((t) => !regionFilter || t.region_id === regionFilter);

  const changeAvailability = async (member: TeamMember, next: TeamMember['availability']) => {
    await updateDocument('team_members', member.id, { availability: next });
    showToast(`Ketersediaan ${member.full_name} diperbarui.`, 'success');
    loadData();
  };

  const openFieldReport = (b: Booking) => {
    setEditReport(b);
    setReportForm({
      field_notes: b.field_notes || '',
      operational_issue: b.operational_issue || '',
      service_evaluation: b.service_evaluation || '',
    });
  };

  const saveFieldReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editReport) return;
    await updateDocument('bookings', editReport.id, reportForm);
    await logActivity({
      userId: user?.uid,
      userName: user?.full_name || 'Admin',
      action: `Memperbarui catatan lapangan & evaluasi ${editReport.booking_code}`,
      module: 'Operasional',
      entityId: editReport.id,
    });
    showToast('Laporan lapangan & evaluasi pelayanan tersimpan.', 'success');
    setEditReport(null);
    loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Manajemen Operasional</h1>
          <p className="text-xs text-dc-text-muted">Pantau jadwal pelaksana, ketersediaan tim, laporan kegiatan, kendala lapangan, dan evaluasi layanan.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5 bg-white">
            <option value="">Semua Wilayah</option>
            {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5 bg-white" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Monitor Booking & Laporan Lapangan */}
        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-sm font-semibold text-dc-text">Monitoring Jadwal &amp; Laporan Kegiatan Lapangan</h2>
          {loading ? (
            <div className="h-40 bg-white border border-dc-border rounded-xl animate-pulse" />
          ) : !filteredBookings.length ? (
            <EmptyState title="Belum ada aktivitas operasional" description="Jadwal pendampingan aktif akan tampil di sini sesuai filter wilayah dan tanggal." />
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((b) => {
                const executors = assignments
                  .filter((a) => a.booking_id === b.id)
                  .map((a) => teamMap.get(a.team_member_id))
                  .filter(Boolean)
                  .join(', ');

                return (
                  <div key={b.id} className="bg-white border border-dc-border rounded-xl p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-dc-text mr-2">{b.booking_code}</span>
                        <span className="text-sm font-semibold text-dc-text">{clientMap.get(b.client_id) || 'Klien'}</span>
                      </div>
                      <StatusLabel label={b.status} tone={getBookingStatusTone(b.status)} />
                    </div>
                    <div className="text-xs text-dc-text-muted">
                      {serviceMap.get(b.service_id) || '-'} · {regionMap.get(b.region_id) || '-'} · {b.service_location} · {formatDate(b.execution_date)} ({b.start_time}–{b.end_time})
                    </div>
                    <div className="text-xs text-dc-text">
                      <span className="text-dc-text-muted">Pelaksana:</span> {executors || 'Belum ditugaskan'}
                    </div>
                    {(b.field_notes || b.operational_issue || b.service_evaluation) && (
                      <div className="p-3 rounded-lg bg-dc-surface border border-dc-border text-xs space-y-1">
                        {b.field_notes && <div><strong>Catatan Lapangan:</strong> {b.field_notes}</div>}
                        {b.operational_issue && <div className="text-dc-danger"><strong>Kendala:</strong> {b.operational_issue}</div>}
                        {b.service_evaluation && <div className="text-dc-success"><strong>Evaluasi:</strong> {b.service_evaluation}</div>}
                      </div>
                    )}
                    <div className="flex justify-end">
                      <Button size="sm" variant="outline" icon={<ClipboardEdit className="w-3.5 h-3.5" />} onClick={() => openFieldReport(b)}>
                        Catat Laporan &amp; Evaluasi
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Ketersediaan Tim */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-dc-text">Ketersediaan Tim Pelaksana</h2>
          <div className="bg-white border border-dc-border rounded-xl divide-y divide-dc-border">
            {!filteredTeam.length ? (
              <div className="p-6 text-center text-xs text-dc-text-muted">Belum ada anggota tim aktif.</div>
            ) : (
              filteredTeam.map((m) => (
                <div key={m.id} className="p-3.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-dc-text truncate">{m.full_name}</div>
                    <div className="text-[11px] text-dc-text-muted truncate">{m.member_category} · {regionMap.get(m.region_id || '') || 'Lintas'}</div>
                  </div>
                  <select
                    value={m.availability}
                    onChange={(e) => changeAvailability(m, e.target.value as TeamMember['availability'])}
                    className="text-xs border border-dc-border rounded-lg px-2 py-1 bg-white"
                  >
                    <option value="tersedia">Tersedia</option>
                    <option value="bertugas">Bertugas</option>
                    <option value="tidak_tersedia">Tidak Tersedia</option>
                  </select>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Modal open={Boolean(editReport)} onClose={() => setEditReport(null)} title={`Laporan Lapangan — ${editReport?.booking_code || ''}`}>
        <form onSubmit={saveFieldReport} className="space-y-3">
          <div>
            <label className="block text-xs font-medium mb-1">Catatan Lapangan &amp; Laporan Kegiatan</label>
            <textarea rows={3} value={reportForm.field_notes} onChange={(e) => setReportForm({ ...reportForm, field_notes: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Kendala Operasional (jika ada)</label>
            <textarea rows={2} value={reportForm.operational_issue} onChange={(e) => setReportForm({ ...reportForm, operational_issue: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Evaluasi Pelayanan</label>
            <textarea rows={2} value={reportForm.service_evaluation} onChange={(e) => setReportForm({ ...reportForm, service_evaluation: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditReport(null)}>Batal</Button>
            <Button type="submit">Simpan Laporan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
