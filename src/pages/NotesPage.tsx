import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Pin,
  Star,
  Archive,
  Copy,
  Edit2,
  Trash2,
  StickyNote,
  Scissors,
  Tag,
} from 'lucide-react';
import { NoteItem } from '../types/database';
import {
  createDocument,
  deleteDocument,
  listCollection,
  updateDocument,
} from '../services/firestoreCrud';
import { logActivity } from '../services/activityService';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { formatDateTime } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const NOTE_CATEGORIES = [
  'Operasional',
  'Admin',
  'Regional',
  'Marketing',
  'Rapat',
  'Ide bisnis',
  'Evaluasi',
  'Informasi penting',
  'Catatan internal',
];

export const NotesPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [viewMode, setViewMode] = useState<'aktif' | 'favorit' | 'arsip'>('aktif');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NoteItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NoteItem | null>(null);
  const [selectedNote, setSelectedNote] = useState<NoteItem | null>(null);

  const [form, setForm] = useState({
    title: '',
    content: '',
    category: NOTE_CATEGORIES[0],
    tagsText: '',
    is_pinned: false,
    is_favorite: false,
  });

  const loadData = async () => {
    setLoading(true);
    const list = await listCollection<NoteItem>('notes', 'updated_at', true);
    setNotes(list);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      content: '',
      category: NOTE_CATEGORIES[0],
      tagsText: '',
      is_pinned: false,
      is_favorite: false,
    });
    setModalOpen(true);
  };

  const openEdit = (n: NoteItem) => {
    setEditing(n);
    setForm({
      title: n.title,
      content: n.content,
      category: n.category || NOTE_CATEGORIES[0],
      tagsText: (n.tags || []).join(', '),
      is_pinned: Boolean(n.is_pinned),
      is_favorite: Boolean(n.is_favorite),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      return showToast('Judul dan isi catatan wajib diisi.', 'error');
    }
    const parsedTags = form.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 20);

    const payload = {
      title: form.title.trim(),
      content: form.content.trim(),
      category: form.category,
      tags: parsedTags,
      is_pinned: form.is_pinned,
      is_favorite: form.is_favorite,
      is_archived: editing ? Boolean(editing.is_archived) : false,
      created_by: editing?.created_by || user?.uid || '',
    };

    if (editing) {
      await updateDocument('notes', editing.id, payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Memperbarui catatan "${payload.title}"`,
        module: 'Catatan',
        entityId: editing.id,
      });
      showToast('Catatan diperbarui.', 'success');
    } else {
      const id = await createDocument('notes', payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Membuat catatan baru "${payload.title}"`,
        module: 'Catatan',
        entityId: id,
      });
      showToast('Catatan baru disimpan.', 'success');
    }
    setModalOpen(false);
    loadData();
  };

  const toggleFlag = async (n: NoteItem, field: 'is_pinned' | 'is_favorite' | 'is_archived') => {
    await updateDocument('notes', n.id, { [field]: !n[field] });
    loadData();
  };

  const handleCopyFull = async (n: NoteItem) => {
    try {
      await navigator.clipboard.writeText(`${n.title}\n\n${n.content}`);
      showToast('Seluruh isi catatan berhasil disalin.', 'success');
    } catch {
      showToast('Gagal menyalin ke clipboard browser.', 'error');
    }
  };

  const handleCopySelection = async () => {
    const sel = window.getSelection()?.toString().trim() || '';
    if (!sel) {
      return showToast('Sorot atau blok sebagian teks terlebih dahulu untuk disalin.', 'info');
    }
    try {
      await navigator.clipboard.writeText(sel);
      showToast('Teks pilihan berhasil disalin.', 'success');
    } catch {
      showToast('Gagal menyalin teks pilihan.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteDocument('notes', deleteTarget.id);
    await logActivity({
      userId: user?.uid,
      userName: user?.full_name || 'Admin',
      action: `Menghapus catatan "${deleteTarget.title}"`,
      module: 'Catatan',
      entityId: deleteTarget.id,
    });
    showToast('Catatan dihapus.', 'success');
    setDeleteTarget(null);
    if (selectedNote?.id === deleteTarget.id) setSelectedNote(null);
    loadData();
  };

  const filtered = notes
    .filter((n) => {
      if (viewMode === 'arsip') {
        if (!n.is_archived) return false;
      } else {
        if (n.is_archived) return false;
        if (viewMode === 'favorit' && !n.is_favorite) return false;
      }
      if (catFilter && n.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchTitle = n.title.toLowerCase().includes(q);
        const matchContent = n.content.toLowerCase().includes(q);
        const matchTags = (n.tags || []).some((t) => t.toLowerCase().includes(q));
        if (!matchTitle && !matchContent && !matchTags) return false;
      }
      return true;
    })
    .sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Catatan Internal</h1>
          <p className="text-xs text-dc-text-muted">
            Pusat catatan operasional, notulen rapat, ide bisnis, dan informasi penting tim.
          </p>
        </div>
        <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreate}>
          Buat Catatan
        </Button>
      </div>

      {/* Filter & Mode Tampilan */}
      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-dc-surface p-1 rounded-lg border border-dc-border w-fit">
          {[
            { id: 'aktif' as const, label: 'Semua Aktif' },
            { id: 'favorit' as const, label: 'Favorit' },
            { id: 'arsip' as const, label: 'Arsip' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === tab.id
                  ? 'bg-white text-dc-text shadow-xs border border-dc-border'
                  : 'text-dc-text-muted hover:text-dc-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2.5 lg:justify-end">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-dc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul, isi, atau tag..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-dc-border rounded-lg"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="text-xs border border-dc-border rounded-lg px-3 py-1.5 bg-white"
          >
            <option value="">Semua Kategori</option>
            {NOTE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-white border border-dc-border rounded-xl animate-pulse" />
          ))}
        </div>
      ) : !filtered.length ? (
        <EmptyState
          title="Belum ada catatan"
          description="Catat hasil rapat, evaluasi lapangan, atau pengingat penting agar seluruh tim tetap selaras."
          action={
            <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreate}>
              Tambah Catatan Pertama
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`bg-white border rounded-xl p-4 flex flex-col justify-between transition-colors ${
                n.is_pinned ? 'border-dc-pink-strong bg-dc-pink-light/15' : 'border-dc-border'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <button
                    onClick={() => setSelectedNote(n)}
                    className="text-left text-sm font-semibold text-dc-text hover:text-dc-pink-strong line-clamp-2"
                  >
                    {n.title}
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleFlag(n, 'is_pinned')}
                      title={n.is_pinned ? 'Lepas sematan' : 'Sematkan catatan'}
                      className={`p-1 rounded-md hover:bg-dc-surface ${
                        n.is_pinned ? 'text-dc-pink-strong' : 'text-dc-text-muted'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => toggleFlag(n, 'is_favorite')}
                      title={n.is_favorite ? 'Hapus favorit' : 'Tandai favorit'}
                      className={`p-1 rounded-md hover:bg-dc-surface ${
                        n.is_favorite ? 'text-dc-warning' : 'text-dc-text-muted'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-1 text-[11px] text-dc-text-muted flex items-center gap-1.5">
                  <span className="font-medium text-dc-blue-strong">{n.category}</span>
                  <span>·</span>
                  <span className="tabular-nums">{formatDateTime(n.updated_at || n.created_at)}</span>
                </div>

                <p
                  onClick={() => setSelectedNote(n)}
                  className="mt-2.5 text-xs text-dc-text-muted leading-relaxed line-clamp-4 whitespace-pre-line cursor-pointer"
                >
                  {n.content}
                </p>

                {n.tags && n.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {n.tags.map((t, idx) => (
                      <span
                        key={`${t}-${idx}`}
                        className="inline-flex items-center gap-1 text-[11px] text-dc-text-muted bg-dc-surface border border-dc-border px-2 py-0.5 rounded-md"
                      >
                        <Tag className="w-2.5 h-2.5" />
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-dc-border flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Copy className="w-3.5 h-3.5" />}
                    onClick={() => handleCopyFull(n)}
                    title="Salin isi catatan"
                  >
                    Salin
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Edit2 className="w-3.5 h-3.5" />}
                    onClick={() => openEdit(n)}
                  >
                    Ubah
                  </Button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleFlag(n, 'is_archived')}
                    title={n.is_archived ? 'Pulihkan dari arsip' : 'Arsipkan catatan'}
                    className="p-1.5 rounded-md text-dc-text-muted hover:bg-dc-surface hover:text-dc-text"
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(n)}
                    title="Hapus catatan"
                    className="p-1.5 rounded-md text-dc-danger hover:bg-[#fbecee]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Detail Catatan (mendukung salin teks pilihan) */}
      <Modal
        open={Boolean(selectedNote)}
        onClose={() => setSelectedNote(null)}
        title={selectedNote?.title || 'Detail Catatan'}
        subtitle={
          selectedNote
            ? `${selectedNote.category} · Diperbarui ${formatDateTime(
                selectedNote.updated_at || selectedNote.created_at
              )}`
            : ''
        }
        maxWidth="lg"
      >
        {selectedNote && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-dc-surface border border-dc-border text-sm text-dc-text whitespace-pre-wrap leading-relaxed select-text">
              {selectedNote.content}
            </div>
            {selectedNote.tags && selectedNote.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedNote.tags.map((t, idx) => (
                  <span
                    key={`${t}-${idx}`}
                    className="text-xs px-2 py-0.5 rounded-md bg-dc-blue-light/60 text-dc-blue-strong"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dc-border">
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Copy className="w-3.5 h-3.5" />}
                  onClick={() => handleCopyFull(selectedNote)}
                >
                  Salin Semua
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Scissors className="w-3.5 h-3.5" />}
                  onClick={handleCopySelection}
                >
                  Salin Teks Pilihan
                </Button>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  const n = selectedNote;
                  setSelectedNote(null);
                  openEdit(n);
                }}
              >
                Edit Catatan
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah / Edit */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Catatan' : 'Buat Catatan Baru'}
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-dc-text mb-1">Judul Catatan *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: Hasil Koordinasi Wilayah Solo Raya"
              className="w-full text-sm border border-dc-border rounded-lg px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-dc-text mb-1">Kategori</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full text-sm border border-dc-border rounded-lg px-3 py-2 bg-white"
              >
                {NOTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-dc-text mb-1">
                Tag (pisahkan dengan koma)
              </label>
              <input
                value={form.tagsText}
                onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                placeholder="solo, prioritas, sop"
                className="w-full text-sm border border-dc-border rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-dc-text mb-1">Isi Catatan *</label>
            <textarea
              required
              rows={6}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Tulis detail catatan internal, poin penting, atau tindak lanjut..."
              className="w-full text-sm border border-dc-border rounded-lg px-3 py-2"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-dc-text cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_pinned}
                onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
                className="rounded border-dc-border"
              />
              <StickyNote className="w-3.5 h-3.5 text-dc-pink-strong" /> Sematkan di atas
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-dc-text cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_favorite}
                onChange={(e) => setForm({ ...form, is_favorite: e.target.checked })}
                className="rounded border-dc-border"
              />
              <Star className="w-3.5 h-3.5 text-dc-warning" /> Tandai sebagai favorit
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-dc-border">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">{editing ? 'Simpan Perubahan' : 'Simpan Catatan'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Catatan"
        message={`Catatan "${deleteTarget?.title}" akan dihapus permanen dari sistem. Lanjutkan?`}
      />
    </div>
  );
};
