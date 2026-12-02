import React, { useEffect, useState } from 'react';
import { Plus, Search, ArrowLeft, Edit2, Power } from 'lucide-react';
import {
  AdminRecord, Booking, Region, ServiceItem, TeamMember, Transaction,
} from '../types/database';
import {
  createDocument, ensureInitialRegions, listCollection, updateDocument,
} from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { formatCurrency, formatDate } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { logActivity } from '../services/activityService';

export const RegionsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [regions, setRegions] = useState<Region[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<Region | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Region | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    status: 'aktif' as 'aktif' | 'nonaktif',
    coordinator_name: '',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    await ensureInitialRegions();
    const [rList, aList, tList, sList, bList, txList] = await Promise.all([
      listCollection<Region>('regions', 'name', false),
      listCollection<AdminRecord>('admins'),
      listCollection<TeamMember>('team_members'),
      listCollection<ServiceItem>('services'),
      listCollection<Booking>('bookings'),
      listCollection<Transaction>('transactions'),
    ]);
    setRegions(rList);
    setAdmins(aList);
    setTeam(tList);
    setServices(sList);
    setBookings(bList);
    setTransactions(txList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', status: 'aktif', coordinator_name: '', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (r: Region) => {
    setEditing(r);
    setForm({
      code: r.code,
      name: r.name,
      status: r.status,
      coordinator_name: r.coordinator_name || '',
      notes: r.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      status: form.status,
      coordinator_name: form.coordinator_name.trim(),
      notes: form.notes.trim(),
    };
    if (!payload.code || !payload.name) {
      return showToast('Kode dan nama wilayah wajib diisi.', 'error');
    }

    if (editing) {
      await updateDocument('regions', editing.id, payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Memperbarui wilayah ${payload.name}`,
        module: 'Manajemen Wilayah',
        entityId: editing.id,
      });
      showToast('Data wilayah diperbarui.', 'success');
    } else {
      const id = await createDocument('regions', payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Menambahkan wilayah baru ${payload.name}`,
        module: 'Manajemen Wilayah',
        entityId: id,
      });
      showToast('Wilayah baru ditambahkan.', 'success');
    }
    setModalOpen(false);
    loadData();
  };

  const toggleStatus = async (r: Region) => {
    const nextStatus = r.status === 'aktif' ? 'nonaktif' : 'aktif';
    await updateDocument('regions', r.id, { status: nextStatus });
    showToast(`Wilayah ${r.name} diubah menjadi ${nextStatus}.`, 'info');
    loadData();
  };

  if (selectedRegion) {
    const regAdmins = admins.filter((a) => a.region_id === selectedRegion.id);
    const regTeam = team.filter((t) => t.region_id === selectedRegion.id);
    const regServices = services.filter(
      (s) => !s.available_region_ids?.length || s.available_region_ids.includes(selectedRegion.id)
    );
    const regBookings = bookings.filter((b) => b.region_id === selectedRegion.id);
    const regTx = transactions.filter((t) => t.region_id === selectedRegion.id);
    const income = regTx.filter((t) => t.type === 'pemasukan').reduce((s, t) => s + Number(t.amount || 0), 0);
    const expense = regTx.filter((t) => t.type === 'pengeluaran').reduce((s, t) => s + Number(t.amount || 0), 0);

    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" icon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={() => setSelectedRegion(null)}>
              Kembali
            </Button>
            <div>
              <h1 className="text-xl font-bold text-dc-text">Wilayah {selectedRegion.name}</h1>
              <p className="text-xs text-dc-text-muted">
                Kode {selectedRegion.code} · Koordinator: {selectedRegion.coordinator_name || 'Belum diatur'} · Status {selectedRegion.status}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEdit(selectedRegion)}>
            Edit Wilayah
          </Button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white border border-dc-border rounded-xl p-4">
            <div className="text-xs text-dc-text-muted">Admin Wilayah</div>
            <div className="text-lg font-bold text-dc-text mt-1 tabular-nums">{regAdmins.length}</div>
          </div>
          <div className="bg-white border border-dc-border rounded-xl p-4">
            <div className="text-xs text-dc-text-muted">Anggota Tim</div>
            <div className="text-lg font-bold text-dc-text mt-1 tabular-nums">{regTeam.length}</div>
          </div>
          <div className="bg-white border border-dc-border rounded-xl p-4">
            <div className="text-xs text-dc-text-muted">Total Booking</div>
            <div className="text-lg font-bold text-dc-text mt-1 tabular-nums">{regBookings.length}</div>
          </div>
          <div className="bg-white border border-dc-border rounded-xl p-4">
            <div className="text-xs text-dc-text-muted">Pendapatan</div>
            <div className="text-lg font-bold text-dc-success mt-1 tabular-nums">{formatCurrency(income)}</div>
          </div>
          <div className="bg-white border border-dc-border rounded-xl p-4">
            <div className="text-xs text-dc-text-muted">Pengeluaran</div>
            <div className="text-lg font-bold text-dc-danger mt-1 tabular-nums">{formatCurrency(expense)}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-dc-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-dc-text mb-3">Admin &amp; Tim Regional</h3>
            <div className="space-y-2 text-xs">
              {regAdmins.map((a) => (
                <div key={a.id} className="flex justify-between py-1.5 border-b border-dc-border">
                  <span className="font-medium text-dc-text">{a.full_name} (Admin)</span>
                  <span className="text-dc-text-muted">{a.position}</span>
                </div>
              ))}
              {regTeam.map((t) => (
                <div key={t.id} className="flex justify-between py-1.5 border-b border-dc-border">
                  <span className="font-medium text-dc-text">{t.full_name}</span>
                  <span className="text-dc-text-muted">{t.member_category} · {t.worker_type}</span>
                </div>
              ))}
              {!regAdmins.length && !regTeam.length && (
                <p className="text-dc-text-muted">Belum ada admin atau anggota tim terdaftar di wilayah ini.</p>
              )}
            </div>
          </div>

          <div className="bg-white border border-dc-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-dc-text mb-3">Layanan Tersedia &amp; Catatan Wilayah</h3>
            <div className="space-y-1.5 text-xs mb-4">
              {regServices.length ? (
                regServices.map((s) => (
                  <div key={s.id} className="flex justify-between py-1 border-b border-dc-border">
                    <span className="text-dc-text">{s.name}</span>
                    <span className="font-mono text-dc-text-muted">{formatCurrency(s.base_rate)}</span>
                  </div>
                ))
              ) : (
                <p className="text-dc-text-muted">Belum ada layanan terhubung.</p>
              )}
            </div>
            <div className="p-3 rounded-lg bg-dc-surface border border-dc-border text-xs text-dc-text-muted">
              <strong className="text-dc-text block mb-1">Catatan Wilayah:</strong>
              {selectedRegion.notes || 'Belum ada catatan wilayah.'}
            </div>
          </div>
        </div>

        <div className="bg-white border border-dc-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-dc-text mb-3">Riwayat Booking Wilayah</h3>
          {!regBookings.length ? (
            <p className="text-xs text-dc-text-muted">Belum ada booking untuk wilayah {selectedRegion.name}.</p>
          ) : (
            <div className="divide-y divide-dc-border text-xs">
              {regBookings.map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-dc-text mr-2">{b.booking_code}</span>
                    <span className="text-dc-text-muted">{b.service_location} · {formatDate(b.execution_date)}</span>
                  </div>
                  <span className="font-medium tabular-nums">{formatCurrency(b.total_fee)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const filtered = regions.filter((r) => {
    const q = search.toLowerCase();
    if (q && !r.name.toLowerCase().includes(q) && !r.code.toLowerCase().includes(q)) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    return true;
  });

  const columns: Column<Region>[] = [
    { key: 'code', header: 'Kode', render: (r) => <span className="font-mono font-semibold text-dc-text">{r.code}</span> },
    { key: 'name', header: 'Nama Wilayah', render: (r) => <span className="font-medium text-dc-text">{r.name}</span> },
    { key: 'coordinator', header: 'Koordinator', render: (r) => <span className="text-dc-text-muted">{r.coordinator_name || '-'}</span> },
    {
      key: 'rekap',
      header: 'Rekap Operasional',
      render: (r) => {
        const bCount = bookings.filter((b) => b.region_id === r.id).length;
        const tCount = team.filter((t) => t.region_id === r.id).length;
        return <span className="text-xs text-dc-text-muted tabular-nums">{tCount} tim · {bCount} booking</span>;
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusLabel label={r.status === 'aktif' ? 'Aktif' : 'Nonaktif'} tone={r.status === 'aktif' ? 'success' : 'neutral'} />,
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" onClick={() => setSelectedRegion(r)}>Detail</Button>
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEdit(r)}>Edit</Button>
          <Button size="sm" variant="ghost" icon={<Power className="w-3.5 h-3.5" />} onClick={() => toggleStatus(r)}>
            {r.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Manajemen Wilayah</h1>
          <p className="text-xs text-dc-text-muted">Kelola 7 wilayah operasional Dampingcare dan rekap kinerja regional.</p>
        </div>
        <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreate}>
          Tambah Wilayah
        </Button>
      </div>

      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-dc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau kode wilayah..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-dc-border rounded-lg focus:outline-none focus:border-dc-pink-strong"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Status</option>
          <option value="aktif">Aktif</option>
          <option value="nonaktif">Nonaktif</option>
        </select>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        loading={loading}
        keyExtractor={(r) => r.id}
        onRowClick={(r) => setSelectedRegion(r)}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Wilayah ${editing.name}` : 'Tambah Wilayah Baru'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Kode Wilayah *</label>
              <input required maxLength={12} placeholder="Misal: SMG" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nama Wilayah *</label>
              <input required maxLength={80} placeholder="Misal: Semarang" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Koordinator Wilayah</label>
              <input maxLength={120} value={form.coordinator_name} onChange={(e) => setForm({ ...form, coordinator_name: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status Operasional</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'aktif' | 'nonaktif' })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Catatan Wilayah</label>
            <textarea rows={3} maxLength={2000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Wilayah</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
