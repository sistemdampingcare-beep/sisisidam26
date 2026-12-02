import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Eye } from 'lucide-react';
import { ActivityLog, AdminRecord, Region } from '../types/database';
import { createDocument, deleteDocument, listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatDate, formatDateTime, todayISO } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { logActivity } from '../services/activityService';

export const AdminsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailAdmin, setDetailAdmin] = useState<AdminRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminRecord | null>(null);
  const [editing, setEditing] = useState<AdminRecord | null>(null);

  const [form, setForm] = useState({
    full_name: '',
    nickname: '',
    whatsapp: '',
    email: '',
    region_id: '',
    position: 'Admin Regional',
    joined_at: todayISO(),
    is_active: true,
    access_level: 'admin_regional' as 'founder' | 'admin_utama' | 'admin_regional',
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    const [aList, rList, lList] = await Promise.all([
      listCollection<AdminRecord>('admins'),
      listCollection<Region>('regions', 'name', false),
      listCollection<ActivityLog>('activity_logs'),
    ]);
    setAdmins(aList);
    setRegions(rList);
    setLogs(lList);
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
      nickname: '',
      whatsapp: '',
      email: '',
      region_id: '',
      position: 'Admin Regional',
      joined_at: todayISO(),
      is_active: true,
      access_level: 'admin_regional',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (a: AdminRecord) => {
    setEditing(a);
    setForm({
      full_name: a.full_name,
      nickname: a.nickname || '',
      whatsapp: a.whatsapp,
      email: a.email,
      region_id: a.region_id || '',
      position: a.position,
      joined_at: a.joined_at || todayISO(),
      is_active: a.is_active,
      access_level: a.access_level,
      notes: a.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      whatsapp: form.whatsapp.trim(),
    };
    if (!payload.full_name || !payload.email || !payload.whatsapp) {
      return showToast('Nama, email Gmail, dan WhatsApp wajib diisi.', 'error');
    }

    if (editing) {
      await updateDocument('admins', editing.id, payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Founder',
        action: `Memperbarui data admin ${payload.full_name}`,
        module: 'Manajemen Admin',
        entityId: editing.id,
      });
      showToast('Data admin diperbarui.', 'success');
    } else {
      const id = await createDocument('admins', payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Founder',
        action: `Menambahkan admin baru ${payload.full_name} (${payload.email})`,
        module: 'Manajemen Admin',
        entityId: id,
      });
      showToast('Admin ditambahkan. Email Gmail tersebut kini dapat login jika aktif.', 'success');
    }
    setModalOpen(false);
    loadData();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteDocument('admins', deleteTarget.id);
    await logActivity({
      userId: user?.uid,
      userName: user?.full_name || 'Founder',
      action: `Menghapus admin ${deleteTarget.full_name}`,
      module: 'Manajemen Admin',
      entityId: deleteTarget.id,
    });
    showToast('Admin dihapus.', 'info');
    setDeleteTarget(null);
    loadData();
  };

  const filtered = admins.filter((a) => {
    const q = search.toLowerCase();
    if (q && !a.full_name.toLowerCase().includes(q) && !a.email.toLowerCase().includes(q)) return false;
    if (regionFilter && a.region_id !== regionFilter) return false;
    return true;
  });

  const columns: Column<AdminRecord>[] = [
    {
      key: 'name',
      header: 'Nama Admin',
      render: (a) => (
        <div>
          <div className="font-medium text-dc-text">{a.full_name}</div>
          <div className="text-xs text-dc-text-muted">{a.nickname ? `${a.nickname} · ` : ''}{a.email}</div>
        </div>
      ),
    },
    { key: 'wa', header: 'WhatsApp', render: (a) => <span className="font-mono text-xs">{a.whatsapp}</span> },
    { key: 'region', header: 'Wilayah', render: (a) => <span>{regionMap.get(a.region_id || '') || 'Pusat'}</span> },
    { key: 'position', header: 'Jabatan & Akses', render: (a) => <div><div>{a.position}</div><div className="text-xs text-dc-text-muted">{a.access_level}</div></div> },
    { key: 'status', header: 'Status', render: (a) => <StatusLabel label={a.is_active ? 'Aktif' : 'Nonaktif'} tone={a.is_active ? 'success' : 'neutral'} /> },
    {
      key: 'actions',
      header: 'Aksi',
      render: (a) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setDetailAdmin(a)}>Detail</Button>
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEdit(a)}>Edit</Button>
          <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-dc-danger" />} onClick={() => setDeleteTarget(a)}>Hapus</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Manajemen Admin</h1>
          <p className="text-xs text-dc-text-muted">Kelola database admin, penempatan wilayah, dan hak akses login Gmail.</p>
        </div>
        <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreate}>
          Tambah Admin
        </Button>
      </div>

      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-dc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama atau email admin..." className="w-full pl-8 pr-3 py-1.5 text-xs border border-dc-border rounded-lg focus:outline-none focus:border-dc-pink-strong" />
        </div>
        <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Wilayah</option>
          {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </div>

      <DataTable data={filtered} columns={columns} loading={loading} keyExtractor={(a) => a.id} onRowClick={(a) => setDetailAdmin(a)} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Data Admin' : 'Tambah Admin Baru'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Nama Lengkap *</label>
              <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nama Panggilan</label>
              <input value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nomor WhatsApp *</label>
              <input required placeholder="08..." value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email Gmail *</label>
              <input required type="email" placeholder="nama@gmail.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Wilayah</label>
              <select value={form.region_id} onChange={(e) => setForm({ ...form, region_id: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="">Pusat / Semua Wilayah</option>
                {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Jabatan *</label>
              <input required value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hak Akses</label>
              <select value={form.access_level} onChange={(e) => setForm({ ...form, access_level: e.target.value as any })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="admin_regional">Admin Regional</option>
                <option value="admin_utama">Admin Utama</option>
                <option value="founder">Founder</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tanggal Bergabung</label>
              <input type="date" value={form.joined_at} onChange={(e) => setForm({ ...form, joined_at: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium pt-1">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Status Aktif (Mengizinkan login ke sistem dengan email di atas)
          </label>
          <div>
            <label className="block text-xs font-medium mb-1">Catatan</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Admin</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailAdmin)} onClose={() => setDetailAdmin(null)} title={detailAdmin?.full_name || 'Detail Admin'}>
        {detailAdmin && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-dc-surface border border-dc-border">
              <div><span className="text-dc-text-muted block">Email</span><span className="font-medium">{detailAdmin.email}</span></div>
              <div><span className="text-dc-text-muted block">WhatsApp</span><span className="font-mono">{detailAdmin.whatsapp}</span></div>
              <div><span className="text-dc-text-muted block">Wilayah</span><span>{regionMap.get(detailAdmin.region_id || '') || 'Pusat'}</span></div>
              <div><span className="text-dc-text-muted block">Bergabung</span><span>{formatDate(detailAdmin.joined_at)}</span></div>
            </div>
            <div>
              <h4 className="font-semibold text-dc-text mb-2">Riwayat Aktivitas Terkait</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {logs.filter((l) => l.user_name === detailAdmin.full_name).slice(0, 8).map((l) => (
                  <div key={l.id} className="py-1.5 border-b border-dc-border">
                    <div className="text-dc-text">{l.action}</div>
                    <div className="text-dc-text-muted">{l.module} · {formatDateTime(l.created_at)}</div>
                  </div>
                ))}
                {!logs.some((l) => l.user_name === detailAdmin.full_name) && (
                  <p className="text-dc-text-muted">Belum ada aktivitas tercatat atas nama admin ini.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Admin"
        message={`Yakin ingin menghapus ${deleteTarget?.full_name} dari database admin?`}
      />
    </div>
  );
};
