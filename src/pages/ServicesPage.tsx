import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Eye } from 'lucide-react';
import { Region, ServiceItem } from '../types/database';
import { createDocument, deleteDocument, listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatCurrency } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { logActivity } from '../services/activityService';

const SERVICE_CATEGORIES = [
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

export const ServicesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<ServiceItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServiceItem | null>(null);
  const [editing, setEditing] = useState<ServiceItem | null>(null);

  const [form, setForm] = useState({
    name: '',
    category: SERVICE_CATEGORIES[0],
    description: '',
    terms: '',
    duration_hours: 4,
    base_rate: 0,
    available_region_ids: [] as string[],
    is_active: true,
  });

  const loadData = async () => {
    setLoading(true);
    const [sList, rList] = await Promise.all([
      listCollection<ServiceItem>('services'),
      listCollection<Region>('regions', 'name', false),
    ]);
    setServices(sList);
    setRegions(rList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const regionMap = new Map(regions.map((r) => [r.id, r.name]));

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      category: SERVICE_CATEGORIES[0],
      description: '',
      terms: '',
      duration_hours: 4,
      base_rate: 0,
      available_region_ids: regions.map((r) => r.id),
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (s: ServiceItem) => {
    setEditing(s);
    setForm({
      name: s.name,
      category: s.category,
      description: s.description || '',
      terms: s.terms || '',
      duration_hours: Number(s.duration_hours || 1),
      base_rate: Number(s.base_rate || 0),
      available_region_ids: s.available_region_ids || [],
      is_active: s.is_active,
    });
    setModalOpen(true);
  };

  const toggleRegion = (id: string) => {
    setForm((prev) => ({
      ...prev,
      available_region_ids: prev.available_region_ids.includes(id)
        ? prev.available_region_ids.filter((x) => x !== id)
        : [...prev.available_region_ids, id],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return showToast('Nama layanan wajib diisi.', 'error');

    const payload = {
      ...form,
      name: form.name.trim(),
      duration_hours: Number(form.duration_hours || 0),
      base_rate: Number(form.base_rate || 0),
    };

    if (editing) {
      await updateDocument('services', editing.id, payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Memperbarui layanan ${payload.name}`,
        module: 'Manajemen Layanan',
        entityId: editing.id,
      });
      showToast('Layanan berhasil diperbarui.', 'success');
    } else {
      const id = await createDocument('services', payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Menambahkan layanan baru ${payload.name}`,
        module: 'Manajemen Layanan',
        entityId: id,
      });
      showToast('Layanan baru ditambahkan.', 'success');
    }
    setModalOpen(false);
    loadData();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteDocument('services', deleteTarget.id);
    showToast('Layanan dihapus.', 'info');
    setDeleteTarget(null);
    loadData();
  };

  const filtered = services.filter((s) => {
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter && s.category !== catFilter) return false;
    return true;
  });

  const columns: Column<ServiceItem>[] = [
    {
      key: 'name',
      header: 'Nama Layanan',
      render: (s) => (
        <div>
          <div className="font-medium text-dc-text">{s.name}</div>
          <div className="text-xs text-dc-text-muted">{s.category}</div>
        </div>
      ),
    },
    { key: 'duration', header: 'Durasi', render: (s) => <span className="tabular-nums">{s.duration_hours} jam</span> },
    { key: 'rate', header: 'Tarif Resmi', align: 'right', render: (s) => <span className="font-mono font-medium">{formatCurrency(s.base_rate)}</span> },
    {
      key: 'regions',
      header: 'Wilayah Tersedia',
      render: (s) => (
        <span className="text-xs text-dc-text-muted">
          {!s.available_region_ids?.length
            ? 'Semua wilayah'
            : s.available_region_ids.map((id) => regionMap.get(id)).filter(Boolean).join(', ')}
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (s) => <StatusLabel label={s.is_active ? 'Aktif' : 'Nonaktif'} tone={s.is_active ? 'success' : 'neutral'} /> },
    {
      key: 'actions',
      header: 'Aksi',
      render: (s) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setDetailItem(s)}>Detail</Button>
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEdit(s)}>Edit</Button>
          <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-dc-danger" />} onClick={() => setDeleteTarget(s)}>Hapus</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Manajemen Layanan</h1>
          <p className="text-xs text-dc-text-muted">Atur katalog layanan pendampingan, durasi, ketentuan, tarif resmi, dan wilayah ketersediaan.</p>
        </div>
        <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreate}>
          Tambah Layanan
        </Button>
      </div>

      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-dc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama layanan..." className="w-full pl-8 pr-3 py-1.5 text-xs border border-dc-border rounded-lg focus:outline-none focus:border-dc-pink-strong" />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Kategori</option>
          {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <DataTable data={filtered} columns={columns} loading={loading} keyExtractor={(s) => s.id} onRowClick={(s) => setDetailItem(s)} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Layanan' : 'Tambah Layanan Baru'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Nama Layanan *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kategori *</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Durasi Standar (Jam) *</label>
              <input required type="number" min={0} step="0.5" value={form.duration_hours} onChange={(e) => setForm({ ...form, duration_hours: Number(e.target.value) })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tarif Resmi (Rp) *</label>
              <input required type="number" min={0} value={form.base_rate} onChange={(e) => setForm({ ...form, base_rate: Number(e.target.value) })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Wilayah Tersedia</label>
            <div className="flex flex-wrap gap-3 p-2.5 rounded-lg border border-dc-border bg-dc-surface">
              {regions.map((r) => (
                <label key={r.id} className="inline-flex items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={form.available_region_ids.includes(r.id)} onChange={() => toggleRegion(r.id)} />
                  <span>{r.name}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Deskripsi Layanan</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Ketentuan Layanan</label>
            <textarea rows={2} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Layanan Aktif
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Layanan</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailItem)} onClose={() => setDetailItem(null)} title={detailItem?.name || 'Detail Layanan'}>
        {detailItem && (
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl bg-dc-surface border border-dc-border grid grid-cols-2 gap-3">
              <div><span className="text-dc-text-muted block">Kategori</span><span className="font-medium">{detailItem.category}</span></div>
              <div><span className="text-dc-text-muted block">Tarif &amp; Durasi</span><span className="font-mono font-semibold">{formatCurrency(detailItem.base_rate)} · {detailItem.duration_hours} jam</span></div>
            </div>
            <div><strong className="block text-dc-text mb-1">Deskripsi</strong><p className="text-dc-text-muted">{detailItem.description || '-'}</p></div>
            <div><strong className="block text-dc-text mb-1">Ketentuan Layanan</strong><p className="text-dc-text-muted">{detailItem.terms || '-'}</p></div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} title="Hapus Layanan" message={`Yakin ingin menghapus layanan ${deleteTarget?.name}?`} />
    </div>
  );
};
