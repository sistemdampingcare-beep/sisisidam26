import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Eye, Shield } from 'lucide-react';
import { Booking, Client, Region } from '../types/database';
import { createDocument, listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { StatusLabel, getBookingStatusTone } from '../components/ui/StatusLabel';
import { formatCurrency, formatDate, todayISO } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { logActivity } from '../services/activityService';

export const ClientsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [clients, setClients] = useState<Client[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailClient, setDetailClient] = useState<Client | null>(null);
  const [editing, setEditing] = useState<Client | null>(null);

  const [form, setForm] = useState({
    full_name: '',
    whatsapp: '',
    region_id: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    admin_notes: '',
    registered_at: todayISO(),
  });

  const loadData = async () => {
    setLoading(true);
    const [cList, rList, bList] = await Promise.all([
      listCollection<Client>('clients'),
      listCollection<Region>('regions', 'name', false),
      listCollection<Booking>('bookings'),
    ]);
    setClients(cList);
    setRegions(rList);
    setBookings(bList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const regionMap = new Map(regions.map((r) => [r.id, r.name]));

  const openCreate = () => {
    setEditing(null);
    setForm({
      full_name: '',
      whatsapp: '',
      region_id: '',
      emergency_contact_name: '',
      emergency_contact_phone: '',
      admin_notes: '',
      registered_at: todayISO(),
    });
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setForm({
      full_name: c.full_name,
      whatsapp: c.whatsapp,
      region_id: c.region_id || '',
      emergency_contact_name: c.emergency_contact_name || '',
      emergency_contact_phone: c.emergency_contact_phone || '',
      admin_notes: c.admin_notes || '',
      registered_at: c.registered_at || todayISO(),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.whatsapp.trim()) {
      return showToast('Nama klien dan nomor WhatsApp wajib diisi.', 'error');
    }

    if (editing) {
      await updateDocument('clients', editing.id, form);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Memperbarui data klien ${form.full_name}`,
        module: 'Data Klien',
        entityId: editing.id,
      });
      showToast('Data klien diperbarui.', 'success');
    } else {
      const id = await createDocument('clients', form);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Mendaftarkan klien baru ${form.full_name}`,
        module: 'Data Klien',
        entityId: id,
      });
      showToast('Klien baru berhasil didaftarkan.', 'success');
    }
    setModalOpen(false);
    loadData();
  };

  const filtered = clients.filter((c) => {
    const q = search.toLowerCase();
    if (q && !c.full_name.toLowerCase().includes(q) && !c.whatsapp.toLowerCase().includes(q)) return false;
    if (regionFilter && c.region_id !== regionFilter) return false;
    return true;
  });

  const columns: Column<Client>[] = [
    { key: 'name', header: 'Nama Klien', render: (c) => <span className="font-medium text-dc-text">{c.full_name}</span> },
    { key: 'wa', header: 'WhatsApp', render: (c) => <span className="font-mono text-xs">{c.whatsapp}</span> },
    { key: 'region', header: 'Wilayah', render: (c) => <span>{regionMap.get(c.region_id || '') || '-'}</span> },
    { key: 'family', header: 'Penanggung Jawab', render: (c) => <span className="text-xs text-dc-text-muted">{c.emergency_contact_name ? `${c.emergency_contact_name} (${c.emergency_contact_phone || '-'})` : '-'}</span> },
    {
      key: 'bookings',
      header: 'Riwayat Booking',
      render: (c) => {
        const count = bookings.filter((b) => b.client_id === c.id).length;
        return <span className="tabular-nums text-xs">{count} booking</span>;
      },
    },
    { key: 'reg', header: 'Terdaftar', render: (c) => <span className="text-xs text-dc-text-muted">{formatDate(c.registered_at)}</span> },
    {
      key: 'actions',
      header: 'Aksi',
      render: (c) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setDetailClient(c)}>Detail</Button>
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEdit(c)}>Edit</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Data Klien</h1>
          <p className="text-xs text-dc-text-muted">Database klien terintegrasi dengan riwayat booking. Informasi medis sensitif tidak disimpan.</p>
        </div>
        <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreate}>
          Tambah Klien
        </Button>
      </div>

      <div className="bg-dc-blue-light/60 border border-[#c4e1f9] rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-dc-text">
        <Shield className="w-4 h-4 text-dc-blue-strong shrink-0" />
        <span>Privasi Klien: Hanya simpan data kontak dan catatan administrasi operasional yang diperlukan.</span>
      </div>

      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-dc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama klien atau nomor WhatsApp..." className="w-full pl-8 pr-3 py-1.5 text-xs border border-dc-border rounded-lg focus:outline-none focus:border-dc-pink-strong" />
        </div>
        <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Wilayah</option>
          {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </div>

      <DataTable data={filtered} columns={columns} loading={loading} keyExtractor={(c) => c.id} onRowClick={(c) => setDetailClient(c)} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Data Klien' : 'Tambah Klien Baru'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Nama Klien *</label>
              <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nomor WhatsApp *</label>
              <input required placeholder="08..." value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Wilayah</label>
              <select value={form.region_id} onChange={(e) => setForm({ ...form, region_id: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="">Pilih Wilayah...</option>
                {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tanggal Pendaftaran</label>
              <input type="date" value={form.registered_at} onChange={(e) => setForm({ ...form, registered_at: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nama Keluarga / Penanggung Jawab</label>
              <input value={form.emergency_contact_name} onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kontak Keluarga</label>
              <input value={form.emergency_contact_phone} onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Catatan Administrasi</label>
            <textarea rows={2} placeholder="Catatan administratif layanan (hindari rekam medis sensitif)" value={form.admin_notes} onChange={(e) => setForm({ ...form, admin_notes: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Klien</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailClient)} onClose={() => setDetailClient(null)} title={detailClient?.full_name || 'Detail Klien'}>
        {detailClient && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-dc-surface border border-dc-border">
              <div><span className="text-dc-text-muted block">WhatsApp</span><span className="font-mono">{detailClient.whatsapp}</span></div>
              <div><span className="text-dc-text-muted block">Wilayah</span><span>{regionMap.get(detailClient.region_id || '') || '-'}</span></div>
              <div><span className="text-dc-text-muted block">Penanggung Jawab</span><span>{detailClient.emergency_contact_name || '-'} ({detailClient.emergency_contact_phone || '-'})</span></div>
              <div><span className="text-dc-text-muted block">Terdaftar</span><span>{formatDate(detailClient.registered_at)}</span></div>
            </div>
            <div>
              <h4 className="font-semibold text-dc-text mb-2">Riwayat Booking Klien</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {bookings.filter((b) => b.client_id === detailClient.id).map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-1.5 border-b border-dc-border">
                    <div>
                      <span className="font-mono font-semibold mr-2">{b.booking_code}</span>
                      <span className="text-dc-text-muted">{formatDate(b.execution_date)} · {b.service_location}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono">{formatCurrency(b.total_fee)}</span>
                      <StatusLabel label={b.status} tone={getBookingStatusTone(b.status)} />
                    </div>
                  </div>
                ))}
                {!bookings.some((b) => b.client_id === detailClient.id) && (
                  <p className="text-dc-text-muted">Klien ini belum memiliki riwayat booking.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
