import React, { useEffect, useState } from 'react';
import { Download, FileDown } from 'lucide-react';
import {
  Booking, Client, Region, ServiceItem, SocialAnalytics, TeamMember, Transaction,
} from '../types/database';
import { listCollection } from '../services/firestoreCrud';
import { Button } from '../components/ui/Button';
import { formatCurrency, formatDate, todayISO } from '../lib/formatters';
import { exportToExcel, exportToPdf } from '../lib/export';

type PeriodPreset = 'today' | 'week' | 'month' | 'year' | 'custom';

export const AnalyticsPage: React.FC = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [social, setSocial] = useState<SocialAnalytics[]>([]);

  const [period, setPeriod] = useState<PeriodPreset>('month');
  const [startDate, setStartDate] = useState(todayISO().slice(0, 8) + '01');
  const [endDate, setEndDate] = useState(todayISO());

  useEffect(() => {
    Promise.all([
      listCollection<Booking>('bookings'),
      listCollection<Transaction>('transactions'),
      listCollection<Region>('regions', 'name', false),
      listCollection<ServiceItem>('services'),
      listCollection<Client>('clients'),
      listCollection<TeamMember>('team_members'),
      listCollection<SocialAnalytics>('social_analytics'),
    ]).then(([b, tx, r, s, c, t, so]) => {
      setBookings(b);
      setTransactions(tx);
      setRegions(r);
      setServices(s);
      setClients(c);
      setTeam(t);
      setSocial(so);
    });
  }, []);

  const applyPreset = (p: PeriodPreset) => {
    setPeriod(p);
    const now = new Date();
    const end = now.toISOString().slice(0, 10);
    if (p === 'today') {
      setStartDate(end);
      setEndDate(end);
    } else if (p === 'week') {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      setStartDate(d.toISOString().slice(0, 10));
      setEndDate(end);
    } else if (p === 'month') {
      setStartDate(end.slice(0, 8) + '01');
      setEndDate(end);
    } else if (p === 'year') {
      setStartDate(end.slice(0, 4) + '-01-01');
      setEndDate(end);
    }
  };

  const inRange = (dateStr?: string) => {
    if (!dateStr) return false;
    return dateStr >= startDate && dateStr <= endDate;
  };

  const fBookings = bookings.filter((b) => inRange(b.execution_date));
  const fTx = transactions.filter((t) => inRange(t.transaction_date));

  const regionReport = regions.map((r) => {
    const rb = fBookings.filter((b) => b.region_id === r.id);
    const inc = fTx.filter((t) => t.region_id === r.id && t.type === 'pemasukan').reduce((s, t) => s + Number(t.amount || 0), 0);
    const exp = fTx.filter((t) => t.region_id === r.id && t.type === 'pengeluaran').reduce((s, t) => s + Number(t.amount || 0), 0);
    return {
      wilayah: r.name,
      booking: rb.length,
      selesai: rb.filter((b) => b.status === 'Selesai').length,
      pendapatan: inc,
      pengeluaran: exp,
      labaBersih: inc - exp,
    };
  });

  const serviceReport = services.map((s) => ({
    layanan: s.name,
    kategori: s.category,
    jumlahBooking: fBookings.filter((b) => b.service_id === s.id).length,
  }));

  const totalFollowersGrowth = social.reduce((s, a) => s + Number(a.followers_growth || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Analitik &amp; Laporan</h1>
          <p className="text-xs text-dc-text-muted">Evaluasi kinerja operasional, keuangan per wilayah, dan pertumbuhan bisnis Dampingcare.</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={() => exportToExcel(`analitik-dampingcare-${startDate}-${endDate}.xlsx`, 'Laporan Wilayah', regionReport)}
          >
            Ekspor Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={<FileDown className="w-3.5 h-3.5" />}
            onClick={() =>
              exportToPdf(
                `analitik-dampingcare-${startDate}-${endDate}.pdf`,
                'Laporan Analitik & Kinerja Wilayah',
                `Periode ${formatDate(startDate)} s.d. ${formatDate(endDate)}`,
                ['Wilayah', 'Booking', 'Selesai', 'Pendapatan', 'Pengeluaran', 'Laba Bersih'],
                regionReport.map((r) => [r.wilayah, r.booking, r.selesai, formatCurrency(r.pendapatan), formatCurrency(r.pengeluaran), formatCurrency(r.labaBersih)])
              )
            }
          >
            Ekspor PDF
          </Button>
        </div>
      </div>

      {/* Filter Periode */}
      <div className="bg-white border border-dc-border rounded-xl p-3 flex flex-wrap items-center gap-2">
        {[
          { id: 'today', label: 'Hari Ini' },
          { id: 'week', label: 'Minggu Ini' },
          { id: 'month', label: 'Bulan Ini' },
          { id: 'year', label: 'Tahun Ini' },
          { id: 'custom', label: 'Rentang Khusus' },
        ].map((p) => (
          <button
            key={p.id}
            onClick={() => applyPreset(p.id as PeriodPreset)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg ${period === p.id ? 'bg-dc-pink-light text-[#a84673]' : 'text-dc-text-muted hover:bg-dc-surface'}`}
          >
            {p.label}
          </button>
        ))}
        <div className="flex items-center gap-2 ml-auto text-xs">
          <input type="date" value={startDate} onChange={(e) => { setPeriod('custom'); setStartDate(e.target.value); }} className="border border-dc-border rounded-lg px-2.5 py-1.5" />
          <span className="text-dc-text-muted">s.d.</span>
          <input type="date" value={endDate} onChange={(e) => { setPeriod('custom'); setEndDate(e.target.value); }} className="border border-dc-border rounded-lg px-2.5 py-1.5" />
        </div>
      </div>

      {/* Ringkasan Periode */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-dc-border rounded-xl p-4">
          <div className="text-xs text-dc-text-muted">Booking Periode Ini</div>
          <div className="text-xl font-bold text-dc-text mt-1 tabular-nums">{fBookings.length}</div>
        </div>
        <div className="bg-white border border-dc-border rounded-xl p-4">
          <div className="text-xs text-dc-text-muted">Total Klien Terdaftar</div>
          <div className="text-xl font-bold text-dc-text mt-1 tabular-nums">{clients.length}</div>
        </div>
        <div className="bg-white border border-dc-border rounded-xl p-4">
          <div className="text-xs text-dc-text-muted">Tim Aktif</div>
          <div className="text-xl font-bold text-dc-text mt-1 tabular-nums">{team.filter((t) => t.membership_status === 'aktif').length}</div>
        </div>
        <div className="bg-white border border-dc-border rounded-xl p-4">
          <div className="text-xs text-dc-text-muted">Pertumbuhan Sosmed (Manual)</div>
          <div className="text-xl font-bold text-dc-blue-strong mt-1 tabular-nums">+{totalFollowersGrowth}</div>
        </div>
      </div>

      {/* Tabel Laporan Wilayah */}
      <div className="bg-white border border-dc-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-dc-border text-sm font-semibold text-dc-text">Kinerja &amp; Keuangan per Wilayah</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-dc-surface border-b border-dc-border text-xs text-dc-text-muted">
                <th className="px-4 py-2.5 text-left">Wilayah</th>
                <th className="px-4 py-2.5 text-right">Booking</th>
                <th className="px-4 py-2.5 text-right">Selesai</th>
                <th className="px-4 py-2.5 text-right">Pendapatan</th>
                <th className="px-4 py-2.5 text-right">Pengeluaran</th>
                <th className="px-4 py-2.5 text-right">Laba Bersih</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dc-border tabular-nums">
              {regionReport.map((r) => (
                <tr key={r.wilayah}>
                  <td className="px-4 py-2.5 font-medium">{r.wilayah}</td>
                  <td className="px-4 py-2.5 text-right">{r.booking}</td>
                  <td className="px-4 py-2.5 text-right">{r.selesai}</td>
                  <td className="px-4 py-2.5 text-right text-dc-success">{formatCurrency(r.pendapatan)}</td>
                  <td className="px-4 py-2.5 text-right text-dc-danger">{formatCurrency(r.pengeluaran)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatCurrency(r.labaBersih)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Layanan */}
      <div className="bg-white border border-dc-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-dc-border text-sm font-semibold text-dc-text">Booking per Layanan</div>
        <div className="divide-y divide-dc-border">
          {!serviceReport.length ? (
            <div className="p-6 text-xs text-dc-text-muted">Belum ada layanan terdaftar.</div>
          ) : (
            serviceReport.map((s) => (
              <div key={s.layanan} className="px-4 py-2.5 flex justify-between text-xs">
                <span>{s.layanan} · <span className="text-dc-text-muted">{s.kategori}</span></span>
                <span className="font-mono font-semibold">{s.jumlahBooking} booking</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
