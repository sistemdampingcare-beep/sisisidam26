import React, { useEffect, useState } from 'react';
import { Plus, Download, Archive, Search, FileText, Trash2 } from 'lucide-react';
import { DocumentRecord } from '../types/database';
import { createDocument, deleteDocument, listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { formatDateTime } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const DOC_CATEGORIES = [
  'SOP operasional', 'SOP admin', 'SOP pelaksana', 'Ketentuan layanan',
  'Syarat dan ketentuan', 'Formulir', 'Template dokumen', 'Dokumen kerja sama', 'Arsip',
];

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '', category: DOC_CATEGORIES[0], file_url: '', file_name: '', file_size_bytes: 0,
  });

  const loadData = async () => {
    setLoading(true);
    const list = await listCollection<DocumentRecord>('documents');
    setDocs(list);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 650 * 1024) {
      showToast('Ukuran file melebihi 650KB untuk penyimpanan langsung. Gunakan tautan URL Google Drive/Storage untuk file besar.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        file_name: file.name,
        file_size_bytes: file.size,
        file_url: String(reader.result || ''),
        title: prev.title || file.name.replace(/\.[^.]+$/, ''),
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.file_name.trim()) {
      return showToast('Judul dokumen dan berkas atau tautan file wajib diisi.', 'error');
    }
    await createDocument('documents', {
      ...form,
      is_archived: false,
      uploaded_by: user?.uid || '',
    });
    showToast('Dokumen berhasil diunggah.', 'success');
    setModalOpen(false);
    setForm({ title: '', category: DOC_CATEGORIES[0], file_url: '', file_name: '', file_size_bytes: 0 });
    loadData();
  };

  const handleDownload = (d: DocumentRecord) => {
    if (!d.file_url) return showToast('Tautan berkas tidak tersedia.', 'error');
    const a = document.createElement('a');
    a.href = d.file_url;
    a.download = d.file_name;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  const filtered = docs.filter((d) => {
    if (Boolean(d.is_archived) !== showArchived) return false;
    if (search && !d.title.toLowerCase().includes(search.toLowerCase()) && !d.file_name.toLowerCase().includes(search.toLowerCase())) return false;
    if (catFilter && d.category !== catFilter) return false;
    return true;
  });

  const columns: Column<DocumentRecord>[] = [
    {
      key: 'title',
      header: 'Dokumen / SOP',
      render: (d) => (
        <div className="flex items-center gap-2.5">
          <FileText className="w-4 h-4 text-dc-blue-strong shrink-0" />
          <div>
            <div className="font-medium text-dc-text">{d.title}</div>
            <div className="text-xs text-dc-text-muted">{d.file_name}</div>
          </div>
        </div>
      ),
    },
    { key: 'cat', header: 'Kategori', render: (d) => <span className="text-xs">{d.category}</span> },
    { key: 'date', header: 'Tanggal Unggah', render: (d) => <span className="text-xs text-dc-text-muted">{formatDateTime(d.created_at)}</span> },
    {
      key: 'actions',
      header: 'Aksi',
      render: (d) => (
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" icon={<Download className="w-3.5 h-3.5" />} onClick={() => handleDownload(d)}>Unduh</Button>
          <Button size="sm" variant="ghost" icon={<Archive className="w-3.5 h-3.5" />} onClick={async () => { await updateDocument('documents', d.id, { is_archived: !d.is_archived }); loadData(); }}>
            {d.is_archived ? 'Pulihkan' : 'Arsipkan'}
          </Button>
          <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-dc-danger" />} onClick={async () => { await deleteDocument('documents', d.id); loadData(); }}>Hapus</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Dokumen &amp; SOP</h1>
          <p className="text-xs text-dc-text-muted">Pusat SOP operasional, formulir, template dokumen, dan arsip kerja sama.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? 'Lihat Dokumen Aktif' : 'Lihat Arsip'}
          </Button>
          <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setModalOpen(true)}>
            Upload Dokumen
          </Button>
        </div>
      </div>

      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-dc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari judul atau nama file..." className="w-full pl-8 pr-3 py-1.5 text-xs border border-dc-border rounded-lg" />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Kategori</option>
          {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <DataTable data={filtered} columns={columns} loading={loading} keyExtractor={(d) => d.id} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Upload Dokumen / SOP">
        <form onSubmit={handleSave} className="space-y-3">
          <input required placeholder="Judul Dokumen *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
            {DOC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div>
            <label className="block text-xs font-medium mb-1">Unggah Berkas (maks. 650KB)</label>
            <input type="file" onChange={handleFileChange} className="w-full text-xs border border-dc-border rounded-lg p-2 bg-dc-surface" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Atau Tautan Dokumen Eksternal</label>
            <input placeholder="https://drive.google.com/..." value={form.file_url} onChange={(e) => setForm({ ...form, file_url: e.target.value, file_name: form.file_name || 'Tautan Dokumen' })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Dokumen</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
