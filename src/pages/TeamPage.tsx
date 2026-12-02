import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Eye, Power } from 'lucide-react';
import { Booking, BookingAssignment, Region, TeamMember } from '../types/database';
import { createDocument, listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { formatCurrency, formatDate, todayISO } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { logActivity } from '../services/activityService';

const TEAM_CATEGORIES = [
  'Founder',
  'Admin Utama',
  'Admin Regional',
  'Koordinator',
  'Pelaksana Lapangan',
  'Tim Kreatif',
  'Tim Teknologi dan Informasi',
  'Anggota Pendukung',
];

export const TeamPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [assignments, setAssignments] = useState<BookingAssignment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailMember, setDetailMember] = useState<TeamMember | null>(null);
  const [editing, setEditing] = useState<TeamMember | null>(null);

  const [form, setForm] = useState({
    full_name: '',
    nickname: '',
    phone: '',
    email: '',
    region_id: '',
    member_category: 'Pelaksana Lapangan',
    education_background: '',
    worker_type: 'Nakes' as 'Nakes' | 'Non-Nakes',
    membership_status: 'aktif' as 'aktif' | 'cuti' | 'nonaktif',
    availability: 'tersedia' as 'tersedia' | 'bertugas' | 'tidak_tersedia',
    joined_at: todayISO(),
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    const [mList, rList, aList, bList] = await Promise.all([
      listCollection<TeamMember>('team_members'),
      listCollection<Region>('regions', 'name', false),
      listCollection<BookingAssignment>('booking_assignments'),
      listCollection<Booking>('bookings'),
    ]);
    setMembers(mList);
    setRegions(rList);
    setAssignments(aList);
    setBookings(bList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const regionMap = new Map(regions.map((r) => [r.id, r.name]));
  const bookingMap = new Map(bookings.map((b) => [b.id, b]));

  const openCreate = () => {
    setEditing(null);
    setForm({
      full_name: '',
      nickname: '',
      phone: '',
      email: '',
      region_id: '',
      member_category: 'Pelaksana Lapangan',
      education_background: '',
      worker_type: 'Nakes',
      membership_status: 'aktif',
      availability: 'tersedia',
      joined_at: todayISO(),
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (m: TeamMember) => {
    setEditing(m);
    setForm({
      full_name: m.full_name,
      nickname: m.nickname || '',
      phone: m.phone,
      email: m.email || '',
      region_id: m.region_id || '',
      member_category: m.member_category,
      education_background: m.education_background || '',
      worker_type: m.worker_type,
      membership_status: m.membership_status,
      availability: m.availability,
      joined_at: m.joined_at || todayISO(),
      notes: m.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.phone.trim()) {
      return showToast('Nama lengkap dan nomor kontak wajib diisi.', 'error');
    }

    if (editing) {
      await updateDocument('team_members', editing.id, form);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Memperbarui anggota tim ${form.full_name}`,
        module: 'Manajemen Tim',
        entityId: editing.id,
      });
      showToast('Data anggota tim diperbarui.', 'success');
    } else {
      const id = await createDocument('team_members', form);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Menambahkan anggota tim ${form.full_name}`,
        module: 'Manajemen Tim',
        entityId: id,
      });
      showToast('Anggota tim ditambahkan.', 'success');
    }
    setModalOpen(false);
    loadData();
  };

  const toggleActive = async (m: TeamMember) => {
    const next = m.membership_status === 'aktif' ? 'nonaktif' : 'aktif';
    await updateDocument('team_members', m.id, { membership_status: next });
    showToast(`Status keanggotaan ${m.full_name} diubah menjadi ${next}.`, 'info');
    loadData();
  };

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    if (q && !m.full_name.toLowerCase().includes(q) && !(m.nickname || '').toLowerCase().includes(q)) return false;
    if (regionFilter && m.region_id !== regionFilter) return false;
    if (catFilter && m.member_category !== catFilter) return false;
    return true;
  });

  const columns: Column<TeamMember>[] = [
    {
      key: 'name',
      header: 'Anggota Tim',
      render: (m) => (
        <div>
          <div className="font-medium text-dc-text">{m.full_name}</div>
          <div className="text-xs text-dc-text-muted">{m.phone} · {m.worker_type}</div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Kategori & Pendidikan',
      render: (m) => (
        <div>
          <div>{m.member_category}</div>
          <div className="text-xs text-dc-text-muted">{m.education_background || '-'}</div>
        </div>
      ),
    },
    { key: 'region', header: 'Wilayah', render: (m) => <span>{regionMap.get(m.region_id || '') || 'Lintas Wilayah'}</span> },
    {
      key: 'availability',
      header: 'Ketersediaan',
      render: (m) => (
        <StatusLabel
          label={m.availability === 'tersedia' ? 'Tersedia' : m.availability === 'bertugas' ? 'Bertugas' : 'Tidak Tersedia'}
          tone={m.availability === 'tersedia' ? 'success' : m.availability === 'bertugas' ? 'blue' : 'neutral'}
        />
      ),
    },
    {
      key: 'status',
      header: 'Keanggotaan',
      render: (m) => (
        <StatusLabel
          label={m.membership_status}
          tone={m.membership_status === 'aktif' ? 'pink' : m.membership_status === 'cuti' ? 'warning' : 'neutral'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (m) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={<Eye className="w-3.5 h-3.5" />} onClick={() => setDetailMember(m)}>Detail</Button>
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEdit(m)}>Edit</Button>
          <Button size="sm" variant="ghost" icon={<Power className="w-3.5 h-3.5" />} onClick={() => toggleActive(m)}>
            {m.membership_status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Manajemen Tim</h1>
          <p className="text-xs text-dc-text-muted">Database anggota Nakes &amp; Non-Nakes, koordinator, pelaksana lapangan, dan tim kreatif.</p>
        </div>
        <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreate}>
          Tambah Anggota
        </Button>
      </div>

      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-dc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama anggota tim..." className="w-full pl-8 pr-3 py-1.5 text-xs border border-dc-border rounded-lg focus:outline-none focus:border-dc-pink-strong" />
        </div>
        <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Wilayah</option>
          {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5">
          <option value="">Semua Kategori</option>
          {TEAM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <DataTable data={filtered} columns={columns} loading={loading} keyExtractor={(m) => m.id} onRowClick={(m) => setDetailMember(m)} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Anggota Tim' : 'Tambah Anggota Tim'}>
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
              <label className="block text-xs font-medium mb-1">Nomor Kontak / WA *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Wilayah</label>
              <select value={form.region_id} onChange={(e) => setForm({ ...form, region_id: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="">Lintas Wilayah</option>
                {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Jenis Anggota *</label>
              <select value={form.member_category} onChange={(e) => setForm({ ...form, member_category: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                {TEAM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kategori Tenaga</label>
              <select value={form.worker_type} onChange={(e) => setForm({ ...form, worker_type: e.target.value as 'Nakes' | 'Non-Nakes' })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="Nakes">Nakes</option>
                <option value="Non-Nakes">Non-Nakes</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Pendidikan / Latar Belakang</label>
              <input placeholder="Misal: S1 Keperawatan / Umum" value={form.education_background} onChange={(e) => setForm({ ...form, education_background: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status Keanggotaan</label>
              <select value={form.membership_status} onChange={(e) => setForm({ ...form, membership_status: e.target.value as any })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="aktif">Aktif</option>
                <option value="cuti">Cuti</option>
                <option value="nonaktif">Nonaktif</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Ketersediaan</label>
              <select value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value as any })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="tersedia">Tersedia</option>
                <option value="bertugas">Bertugas</option>
                <option value="tidak_tersedia">Tidak Tersedia</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Catatan</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Anggota</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailMember)} onClose={() => setDetailMember(null)} title={detailMember?.full_name || 'Detail Anggota Tim'}>
        {detailMember && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-dc-surface border border-dc-border">
              <div><span className="text-dc-text-muted block">Kategori</span><span className="font-medium">{detailMember.member_category} ({detailMember.worker_type})</span></div>
              <div><span className="text-dc-text-muted block">Wilayah</span><span>{regionMap.get(detailMember.region_id || '') || 'Lintas Wilayah'}</span></div>
              <div><span className="text-dc-text-muted block">Kontak</span><span className="font-mono">{detailMember.phone}</span></div>
              <div><span className="text-dc-text-muted block">Bergabung</span><span>{formatDate(detailMember.joined_at)}</span></div>
            </div>
            <div>
              <h4 className="font-semibold text-dc-text mb-2">Riwayat Penugasan Pendampingan</h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {assignments.filter((a) => a.team_member_id === detailMember.id).map((a) => {
                  const bk = bookingMap.get(a.booking_id);
                  return (
                    <div key={a.id} className="flex justify-between py-1.5 border-b border-dc-border">
                      <div>
                        <div className="font-medium text-dc-text">{bk?.booking_code || a.booking_id} · {bk?.service_location || '-'}</div>
                        <div className="text-dc-text-muted">{formatDate(bk?.execution_date)} · {a.assignment_status}</div>
                      </div>
                      <span className="font-mono">{formatCurrency(a.executor_fee)}</span>
                    </div>
                  );
                })}
                {!assignments.some((a) => a.team_member_id === detailMember.id) && (
                  <p className="text-dc-text-muted">Belum ada riwayat penugasan untuk anggota ini.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
