import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { PartnerItem, ProjectItem, Region } from '../types/database';
import { createDocument, deleteDocument, listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { formatDate, todayISO } from '../lib/formatters';
import { useToast } from '../contexts/ToastContext';

const PROJECT_TYPES = [
  'Proyek internal',
  'Pengembangan sistem',
  'Pengembangan layanan',
  'Kolaborasi bisnis',
  'Kolaborasi instansi',
  'Kolaborasi komunitas',
  'Ide pengembangan',
];

export const ProjectsPage: React.FC = () => {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'projects' | 'partners'>('projects');
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [partners, setPartners] = useState<PartnerItem[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pForm, setPForm] = useState({
    name: '', project_type: PROJECT_TYPES[0], description: '', pic_name: '',
    start_date: todayISO(), target_date: todayISO(), status: 'perencanaan' as any,
    priority: 'sedang' as any, notes: '', supporting_doc_url: '',
  });
  const [mForm, setMForm] = useState({
    name: '', partner_type: 'Kolaborasi Bisnis', region_id: '', contact_person: '', contact_phone: '', status: 'aktif' as any, notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    const [p, m, r] = await Promise.all([
      listCollection<ProjectItem>('projects'),
      listCollection<PartnerItem>('partners'),
      listCollection<Region>('regions', 'name', false),
    ]);
    setProjects(p);
    setPartners(m);
    setRegions(r);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const regionMap = new Map(regions.map((r) => [r.id, r.name]));

  const openCreateModal = () => {
    setEditingId(null);
    setPForm({
      name: '', project_type: PROJECT_TYPES[0], description: '', pic_name: '',
      start_date: todayISO(), target_date: todayISO(), status: 'perencanaan',
      priority: 'sedang', notes: '', supporting_doc_url: '',
    });
    setMForm({
      name: '', partner_type: 'Kolaborasi Bisnis', region_id: '',
      contact_person: '', contact_phone: '', status: 'aktif', notes: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'projects') {
      if (editingId) await updateDocument('projects', editingId, pForm);
      else await createDocument('projects', pForm);
    } else {
      if (editingId) await updateDocument('partners', editingId, mForm);
      else await createDocument('partners', mForm);
    }
    showToast('Data berhasil disimpan.', 'success');
    setModalOpen(false);
    setEditingId(null);
    loadData();
  };

  const pCols: Column<ProjectItem>[] = [
    { key: 'name', header: 'Proyek', render: (p) => <div><div className="font-medium text-dc-text">{p.name}</div><div className="text-xs text-dc-text-muted">{p.project_type}</div></div> },
    { key: 'pic', header: 'Penanggung Jawab', render: (p) => <span>{p.pic_name}</span> },
    { key: 'target', header: 'Target Selesai', render: (p) => <span className="text-xs font-mono tabular-nums">{formatDate(p.target_date)}</span> },
    { key: 'priority', header: 'Prioritas', render: (p) => <StatusLabel label={p.priority} tone={p.priority === 'kritis' || p.priority === 'tinggi' ? 'danger' : 'blue'} /> },
    { key: 'status', header: 'Status', render: (p) => <StatusLabel label={p.status} tone={p.status === 'selesai' ? 'success' : p.status === 'berjalan' ? 'pink' : 'warning'} /> },
    {
      key: 'actions',
      header: 'Aksi',
      render: (p) => (
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => { setEditingId(p.id); setPForm({ name: p.name, project_type: p.project_type, description: p.description || '', pic_name: p.pic_name, start_date: p.start_date || todayISO(), target_date: p.target_date || todayISO(), status: p.status, priority: p.priority, notes: p.notes || '', supporting_doc_url: p.supporting_doc_url || '' }); setModalOpen(true); }}>Edit</Button>
          <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-dc-danger" />} onClick={async () => { await deleteDocument('projects', p.id); loadData(); }}>Hapus</Button>
        </div>
      ),
    },
  ];

  const mCols: Column<PartnerItem>[] = [
    { key: 'name', header: 'Nama Kolaborasi', render: (m) => <div><div className="font-medium text-dc-text">{m.name}</div><div className="text-xs text-dc-text-muted">{m.partner_type}</div></div> },
    { key: 'region', header: 'Wilayah', render: (m) => <span>{regionMap.get(m.region_id || '') || 'Lintas Wilayah'}</span> },
    { key: 'cp', header: 'Narahubung', render: (m) => <span className="text-xs">{m.contact_person || '-'} ({m.contact_phone || '-'})</span> },
    { key: 'status', header: 'Status', render: (m) => <StatusLabel label={m.status} tone={m.status === 'aktif' ? 'success' : 'neutral'} /> },
    {
      key: 'actions',
      header: 'Aksi',
      render: (m) => (
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => { setEditingId(m.id); setMForm({ name: m.name, partner_type: m.partner_type, region_id: m.region_id || '', contact_person: m.contact_person || '', contact_phone: m.contact_phone || '', status: m.status, notes: m.notes || '' }); setModalOpen(true); }}>Edit</Button>
          <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-dc-danger" />} onClick={async () => { await deleteDocument('partners', m.id); loadData(); }}>Hapus</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Proyek &amp; Kerja Sama</h1>
          <p className="text-xs text-dc-text-muted">Kelola proyek internal, pengembangan layanan, dan program kolaborasi.</p>
        </div>
        <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreateModal}>
          {tab === 'projects' ? 'Tambah Proyek' : 'Tambah Kolaborasi'}
        </Button>
      </div>

      <div className="inline-flex p-1 bg-white border border-dc-border rounded-xl gap-1">
        <button onClick={() => setTab('projects')} className={`px-3 py-1.5 text-xs font-medium rounded-lg ${tab === 'projects' ? 'bg-dc-pink-light text-[#a84673]' : 'text-dc-text-muted'}`}>
          Daftar Proyek
        </button>
        <button onClick={() => setTab('partners')} className={`px-3 py-1.5 text-xs font-medium rounded-lg ${tab === 'partners' ? 'bg-dc-pink-light text-[#a84673]' : 'text-dc-text-muted'}`}>
          Kolaborasi
        </button>
      </div>

      {tab === 'projects' ? (
        <DataTable data={projects} columns={pCols} loading={loading} keyExtractor={(p) => p.id} />
      ) : (
        <DataTable data={partners} columns={mCols} loading={loading} keyExtractor={(m) => m.id} />
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={tab === 'projects' ? 'Kelola Proyek' : 'Kelola Kolaborasi'}>
        <form onSubmit={handleSave} className="space-y-3">
          {tab === 'projects' ? (
            <>
              <input required placeholder="Nama Proyek *" value={pForm.name} onChange={(e) => setPForm({ ...pForm, name: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select value={pForm.project_type} onChange={(e) => setPForm({ ...pForm, project_type: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  {PROJECT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input required placeholder="Penanggung Jawab (PIC) *" value={pForm.pic_name} onChange={(e) => setPForm({ ...pForm, pic_name: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
                <input type="date" value={pForm.start_date} onChange={(e) => setPForm({ ...pForm, start_date: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
                <input type="date" value={pForm.target_date} onChange={(e) => setPForm({ ...pForm, target_date: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
                <select value={pForm.status} onChange={(e) => setPForm({ ...pForm, status: e.target.value as any })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  <option value="perencanaan">Perencanaan</option><option value="berjalan">Berjalan</option><option value="ditunda">Ditunda</option><option value="selesai">Selesai</option>
                </select>
                <select value={pForm.priority} onChange={(e) => setPForm({ ...pForm, priority: e.target.value as any })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  <option value="rendah">Rendah</option><option value="sedang">Sedang</option><option value="tinggi">Tinggi</option><option value="kritis">Kritis</option>
                </select>
              </div>
              <textarea rows={2} placeholder="Deskripsi & catatan..." value={pForm.description} onChange={(e) => setPForm({ ...pForm, description: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Nama Pihak / Kolaborasi *" value={mForm.name} onChange={(e) => setMForm({ ...mForm, name: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
                <input required placeholder="Jenis Kolaborasi (Bisnis / Komunitas / Instansi)" value={mForm.partner_type} onChange={(e) => setMForm({ ...mForm, partner_type: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
                <select value={mForm.region_id} onChange={(e) => setMForm({ ...mForm, region_id: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  <option value="">Lintas Wilayah</option>
                  {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <select value={mForm.status} onChange={(e) => setMForm({ ...mForm, status: e.target.value as any })} className="text-sm border border-dc-border rounded-lg px-3 py-2">
                  <option value="prospek">Prospek</option><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option>
                </select>
                <input placeholder="Narahubung (Contact Person)" value={mForm.contact_person} onChange={(e) => setMForm({ ...mForm, contact_person: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
                <input placeholder="No. Telp Narahubung" value={mForm.contact_phone} onChange={(e) => setMForm({ ...mForm, contact_phone: e.target.value })} className="text-sm border border-dc-border rounded-lg px-3 py-2" />
              </div>
              <textarea rows={2} placeholder="Catatan kolaborasi..." value={mForm.notes} onChange={(e) => setMForm({ ...mForm, notes: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
