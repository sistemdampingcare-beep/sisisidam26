import React, { useEffect, useState } from 'react';
import { Plus, Download, FileDown, Edit2, Trash2 } from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import { Booking, Region, Transaction } from '../types/database';
import { createDocument, deleteDocument, listCollection, updateDocument } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { DataTable, Column } from '../components/ui/DataTable';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { formatCurrency, formatDate, todayISO } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { createNotification, logActivity } from '../services/activityService';
import { exportToExcel, exportToPdf } from '../lib/export';

const INCOME_CATEGORIES = ['Pembayaran layanan', 'Biaya tambahan', 'Pendapatan lainnya'];
const EXPENSE_CATEGORIES = [
  'Pembayaran pelaksana',
  'Transportasi',
  'Konsumsi',
  'Operasional',
  'Administrasi',
  'Pemasaran',
  'Pengeluaran lainnya',
];

export const FinancePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'riwayat' | 'bulanan' | 'wilayah' | 'labarugi'>('riwayat');
  const [typeFilter, setTypeFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const [form, setForm] = useState({
    type: 'pemasukan' as 'pemasukan' | 'pengeluaran',
    category: INCOME_CATEGORIES[0],
    transaction_date: todayISO(),
    amount: 0,
    payment_method: 'Transfer Bank',
    proof_url: '',
    booking_id: '',
    region_id: '',
    description: '',
  });

  const loadData = async () => {
    setLoading(true);
    const [txList, rList, bList] = await Promise.all([
      listCollection<Transaction>('transactions'),
      listCollection<Region>('regions', 'name', false),
      listCollection<Booking>('bookings'),
    ]);
    setTransactions(txList);
    setRegions(rList);
    setBookings(bList);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const regionMap = new Map(regions.map((r) => [r.id, r.name]));
  const bookingMap = new Map(bookings.map((b) => [b.id, b.booking_code]));

  const openCreate = () => {
    setEditing(null);
    setForm({
      type: 'pemasukan',
      category: INCOME_CATEGORIES[0],
      transaction_date: todayISO(),
      amount: 0,
      payment_method: 'Transfer Bank',
      proof_url: '',
      booking_id: '',
      region_id: '',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: Transaction) => {
    setEditing(t);
    setForm({
      type: t.type,
      category: t.category,
      transaction_date: t.transaction_date,
      amount: Number(t.amount),
      payment_method: t.payment_method,
      proof_url: t.proof_url || '',
      booking_id: t.booking_id || '',
      region_id: t.region_id || '',
      description: t.description,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim() || Number(form.amount) < 0) {
      return showToast('Lengkapi deskripsi dan nominal transaksi yang valid.', 'error');
    }

    const payload = {
      ...form,
      amount: Number(form.amount),
      description: form.description.trim(),
      created_by: user?.uid || '',
    };

    if (editing) {
      await updateDocument('transactions', editing.id, payload);
      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Admin',
        action: `Memperbarui transaksi ${payload.description}`,
        module: 'Keuangan',
        entityId: editing.id,
      });
      showToast('Transaksi diperbarui.', 'success');
    } else {
      const id = await createDocument('transactions', payload);
      await Promise.all([
        logActivity({
          userId: user?.uid,
          userName: user?.full_name || 'Admin',
          action: `Mencatat ${payload.type} ${formatCurrency(payload.amount)}`,
          module: 'Keuangan',
          entityId: id,
        }),
        createNotification({
          title: payload.type === 'pemasukan' ? 'Pemasukan Baru' : 'Pengeluaran Baru',
          message: `${payload.description} sebesar ${formatCurrency(payload.amount)} telah dicatat.`,
          type: 'keuangan',
          relatedEntity: 'transactions',
          relatedId: id,
        }),
      ]);
      showToast('Transaksi keuangan tersimpan.', 'success');
    }

    setModalOpen(false);
    loadData();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteDocument('transactions', deleteTarget.id);
    showToast('Transaksi dihapus.', 'info');
    setDeleteTarget(null);
    loadData();
  };

  const filtered = transactions.filter((t) => {
    if (typeFilter && t.type !== typeFilter) return false;
    if (regionFilter && t.region_id !== regionFilter) return false;
    return true;
  });

  const totalIncome = filtered.filter((t) => t.type === 'pemasukan').reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalExpense = filtered.filter((t) => t.type === 'pengeluaran').reduce((s, t) => s + Number(t.amount || 0), 0);
  const netBalance = totalIncome - totalExpense;

  // Cashflow & Rekap Bulanan
  const monthlyMap: Record<string, { month: string; income: number; expense: number; net: number }> = {};
  filtered.forEach((t) => {
    const m = t.transaction_date?.slice(0, 7);
    if (!m) return;
    if (!monthlyMap[m]) monthlyMap[m] = { month: m, income: 0, expense: 0, net: 0 };
    if (t.type === 'pemasukan') monthlyMap[m].income += Number(t.amount || 0);
    else monthlyMap[m].expense += Number(t.amount || 0);
    monthlyMap[m].net = monthlyMap[m].income - monthlyMap[m].expense;
  });
  const monthlyRows = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month));

  // Laporan Per Wilayah
  const regionalRows = regions.map((r) => {
    const inc = transactions.filter((t) => t.region_id === r.id && t.type === 'pemasukan').reduce((s, t) => s + Number(t.amount || 0), 0);
    const exp = transactions.filter((t) => t.region_id === r.id && t.type === 'pengeluaran').reduce((s, t) => s + Number(t.amount || 0), 0);
    return { name: r.name, income: inc, expense: exp, net: inc - exp };
  });

  // Laba Rugi per Kategori
  const incomeByCat = INCOME_CATEGORIES.map((c) => ({
    category: c,
    total: filtered.filter((t) => t.type === 'pemasukan' && t.category === c).reduce((s, t) => s + Number(t.amount || 0), 0),
  }));
  const expenseByCat = EXPENSE_CATEGORIES.map((c) => ({
    category: c,
    total: filtered.filter((t) => t.type === 'pengeluaran' && t.category === c).reduce((s, t) => s + Number(t.amount || 0), 0),
  }));

  const columns: Column<Transaction>[] = [
    { key: 'date', header: 'Tanggal', render: (t) => <span className="font-mono text-xs">{formatDate(t.transaction_date)}</span> },
    {
      key: 'type',
      header: 'Jenis',
      render: (t) => <StatusLabel label={t.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'} tone={t.type === 'pemasukan' ? 'success' : 'danger'} />,
    },
    {
      key: 'desc',
      header: 'Kategori & Deskripsi',
      render: (t) => (
        <div>
          <div className="font-medium text-dc-text">{t.description}</div>
          <div className="text-xs text-dc-text-muted">
            {t.category}{t.booking_id ? ` · ${bookingMap.get(t.booking_id) || 'Booking'}` : ''}
          </div>
        </div>
      ),
    },
    { key: 'region', header: 'Wilayah', render: (t) => <span className="text-xs">{regionMap.get(t.region_id || '') || 'Pusat'}</span> },
    { key: 'method', header: 'Metode', render: (t) => <span className="text-xs text-dc-text-muted">{t.payment_method}</span> },
    {
      key: 'amount',
      header: 'Nominal',
      align: 'right',
      render: (t) => (
        <span className={`font-mono font-semibold ${t.type === 'pemasukan' ? 'text-dc-success' : 'text-dc-danger'}`}>
          {t.type === 'pemasukan' ? '+' : '-'}{formatCurrency(t.amount)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (t) => (
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" icon={<Edit2 className="w-3.5 h-3.5" />} onClick={() => openEdit(t)}>Edit</Button>
          <Button size="sm" variant="ghost" icon={<Trash2 className="w-3.5 h-3.5 text-dc-danger" />} onClick={() => setDeleteTarget(t)}>Hapus</Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Manajemen Keuangan</h1>
          <p className="text-xs text-dc-text-muted">Pencatatan kas masuk/keluar, arus kas, rekap wilayah, dan laporan laba rugi terintegrasi.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={() =>
              exportToExcel(
                'laporan-keuangan-dampingcare.xlsx',
                'Keuangan',
                filtered.map((t) => ({
                  Tanggal: t.transaction_date,
                  Jenis: t.type,
                  Kategori: t.category,
                  Deskripsi: t.description,
                  Wilayah: regionMap.get(t.region_id || '') || 'Pusat',
                  Metode: t.payment_method,
                  Nominal: t.amount,
                }))
              )
            }
          >
            Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={<FileDown className="w-3.5 h-3.5" />}
            onClick={() =>
              exportToPdf(
                'laporan-keuangan-dampingcare.pdf',
                'Laporan Keuangan',
                `Pemasukan: ${formatCurrency(totalIncome)} | Pengeluaran: ${formatCurrency(totalExpense)} | Saldo Bersih: ${formatCurrency(netBalance)}`,
                ['Tanggal', 'Jenis', 'Kategori', 'Deskripsi', 'Wilayah', 'Nominal'],
                filtered.map((t) => [
                  formatDate(t.transaction_date),
                  t.type,
                  t.category,
                  t.description,
                  regionMap.get(t.region_id || '') || 'Pusat',
                  formatCurrency(t.amount),
                ])
              )
            }
          >
            PDF
          </Button>
          <Button size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={openCreate}>
            Tambah Transaksi
          </Button>
        </div>
      </div>

      {/* Ringkasan Saldo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-dc-border rounded-xl p-4">
          <div className="text-xs text-dc-text-muted">Total Pemasukan</div>
          <div className="text-xl font-bold text-dc-success mt-1 tabular-nums">{formatCurrency(totalIncome)}</div>
        </div>
        <div className="bg-white border border-dc-border rounded-xl p-4">
          <div className="text-xs text-dc-text-muted">Total Pengeluaran</div>
          <div className="text-xl font-bold text-dc-danger mt-1 tabular-nums">{formatCurrency(totalExpense)}</div>
        </div>
        <div className="bg-white border border-dc-border rounded-xl p-4">
          <div className="text-xs text-dc-text-muted">Saldo Bersih</div>
          <div className={`text-xl font-bold mt-1 tabular-nums ${netBalance >= 0 ? 'text-dc-text' : 'text-dc-danger'}`}>
            {formatCurrency(netBalance)}
          </div>
        </div>
      </div>

      {/* Grafik Arus Kas */}
      <div className="bg-white border border-dc-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-dc-text mb-3">Grafik Arus Kas Bulanan</h2>
        {!monthlyRows.length ? (
          <EmptyState title="Belum ada arus kas" description="Tambahkan transaksi pemasukan atau pengeluaran untuk menampilkan grafik arus kas." />
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8EAF0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7B8492' }} />
                <YAxis tick={{ fontSize: 11, fill: '#7B8492' }} />
                <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0))} />
                <Area type="monotone" dataKey="income" name="Pemasukan" stroke="#269B70" fill="#e7f6f0" strokeWidth={2} />
                <Area type="monotone" dataKey="expense" name="Pengeluaran" stroke="#D95D68" fill="#fbecee" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Tabs Sub-Laporan + Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white border border-dc-border rounded-lg">
          {[
            { id: 'riwayat', label: 'Riwayat Transaksi' },
            { id: 'bulanan', label: 'Rekap Bulanan' },
            { id: 'wilayah', label: 'Per Wilayah' },
            { id: 'labarugi', label: 'Laba & Rugi' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === t.id ? 'bg-dc-pink-light text-[#a84673]' : 'text-dc-text-muted hover:text-dc-text'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5 bg-white">
            <option value="">Semua Jenis</option>
            <option value="pemasukan">Pemasukan</option>
            <option value="pengeluaran">Pengeluaran</option>
          </select>
          <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} className="text-xs border border-dc-border rounded-lg px-3 py-1.5 bg-white">
            <option value="">Semua Wilayah</option>
            {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      </div>

      {tab === 'riwayat' && <DataTable data={filtered} columns={columns} loading={loading} keyExtractor={(t) => t.id} />}

      {tab === 'bulanan' && (
        <div className="bg-white border border-dc-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-dc-surface border-b border-dc-border text-xs text-dc-text-muted">
                <th className="px-4 py-3 text-left">Periode</th>
                <th className="px-4 py-3 text-right">Pemasukan</th>
                <th className="px-4 py-3 text-right">Pengeluaran</th>
                <th className="px-4 py-3 text-right">Saldo Bersih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dc-border tabular-nums">
              {monthlyRows.map((m) => (
                <tr key={m.month}>
                  <td className="px-4 py-3 font-mono">{m.month}</td>
                  <td className="px-4 py-3 text-right text-dc-success">{formatCurrency(m.income)}</td>
                  <td className="px-4 py-3 text-right text-dc-danger">{formatCurrency(m.expense)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatCurrency(m.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'wilayah' && (
        <div className="bg-white border border-dc-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-dc-surface border-b border-dc-border text-xs text-dc-text-muted">
                <th className="px-4 py-3 text-left">Wilayah</th>
                <th className="px-4 py-3 text-right">Pemasukan</th>
                <th className="px-4 py-3 text-right">Pengeluaran</th>
                <th className="px-4 py-3 text-right">Selisih Bersih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dc-border tabular-nums">
              {regionalRows.map((r) => (
                <tr key={r.name}>
                  <td className="px-4 py-3 font-medium">{r.name}</td>
                  <td className="px-4 py-3 text-right text-dc-success">{formatCurrency(r.income)}</td>
                  <td className="px-4 py-3 text-right text-dc-danger">{formatCurrency(r.expense)}</td>
                  <td className="px-4 py-3 text-right font-semibold">{formatCurrency(r.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'labarugi' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-dc-border rounded-xl p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-dc-success">Rincian Pendapatan</h3>
            {incomeByCat.map((item) => (
              <div key={item.category} className="flex justify-between text-xs py-1.5 border-b border-dc-border">
                <span>{item.category}</span>
                <span className="font-mono font-medium">{formatCurrency(item.total)}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm font-bold pt-2">
              <span>Total Pendapatan</span>
              <span className="font-mono text-dc-success">{formatCurrency(totalIncome)}</span>
            </div>
          </div>
          <div className="bg-white border border-dc-border rounded-xl p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-dc-danger">Rincian Pengeluaran</h3>
            {expenseByCat.map((item) => (
              <div key={item.category} className="flex justify-between text-xs py-1.5 border-b border-dc-border">
                <span>{item.category}</span>
                <span className="font-mono font-medium">{formatCurrency(item.total)}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm font-bold pt-2">
              <span>Total Pengeluaran</span>
              <span className="font-mono text-dc-danger">{formatCurrency(totalExpense)}</span>
            </div>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Transaksi' : 'Catat Transaksi Baru'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Jenis Transaksi *</label>
              <select
                value={form.type}
                onChange={(e) => {
                  const t = e.target.value as 'pemasukan' | 'pengeluaran';
                  setForm({ ...form, type: t, category: t === 'pemasukan' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0] });
                }}
                className="w-full text-sm border border-dc-border rounded-lg px-3 py-2"
              >
                <option value="pemasukan">Pemasukan</option>
                <option value="pengeluaran">Pengeluaran</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kategori *</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                {(form.type === 'pemasukan' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tanggal Transaksi *</label>
              <input required type="date" value={form.transaction_date} onChange={(e) => setForm({ ...form, transaction_date: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nominal (Rp) *</label>
              <input required type="number" min={0} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Metode Pembayaran *</label>
              <input required value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Wilayah</label>
              <select value={form.region_id} onChange={(e) => setForm({ ...form, region_id: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="">Pusat / Umum</option>
                {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hubungkan ke Booking (opsional)</label>
              <select value={form.booking_id} onChange={(e) => setForm({ ...form, booking_id: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2">
                <option value="">Tidak dihubungkan</option>
                {bookings.map((b) => <option key={b.id} value={b.id}>{b.booking_code}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tautan Bukti Transaksi (opsional)</label>
              <input placeholder="https://..." value={form.proof_url} onChange={(e) => setForm({ ...form, proof_url: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Deskripsi Transaksi *</label>
            <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full text-sm border border-dc-border rounded-lg px-3 py-2" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Batal</Button>
            <Button type="submit">Simpan Transaksi</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} title="Hapus Transaksi" message={`Yakin ingin menghapus transaksi "${deleteTarget?.description}"?`} />
    </div>
  );
};
