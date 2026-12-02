import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  MapPin,
  ShieldCheck,
  Users,
  Contact,
  CalendarCheck,
  Wallet,
  TrendingDown,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { fetchDashboardData } from '../services/dashboardService';
import { formatCurrency, formatDate, formatDateTime } from '../lib/formatters';
import { StatusLabel, getBookingStatusTone } from '../components/ui/StatusLabel';
import { EmptyState } from '../components/ui/EmptyState';
import { AppPageId } from '../types/database';

export const DashboardPage: React.FC<{ onNavigate: (p: AppPageId) => void }> = ({ onNavigate }) => {
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchDashboardData>> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-24 bg-white border border-dc-border rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 bg-white border border-dc-border rounded-xl animate-pulse" />
          <div className="h-72 bg-white border border-dc-border rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  const s = data?.stats;
  const kpiCards = [
    { label: 'Total Wilayah', value: s?.totalRegions ?? 0, icon: MapPin, tone: 'blue' },
    { label: 'Total Admin', value: s?.totalAdmins ?? 0, icon: ShieldCheck, tone: 'pink' },
    { label: 'Total Anggota Tim', value: s?.totalTeam ?? 0, icon: Users, tone: 'blue' },
    { label: 'Total Klien', value: s?.totalClients ?? 0, icon: Contact, tone: 'pink' },
    { label: 'Total Booking', value: s?.totalBookings ?? 0, icon: CalendarCheck, tone: 'blue' },
    { label: 'Booking Aktif', value: s?.activeBookings ?? 0, icon: Clock, tone: 'pink' },
    { label: 'Booking Selesai', value: s?.completedBookings ?? 0, icon: CheckCircle2, tone: 'blue' },
    { label: 'Total Pendapatan', value: formatCurrency(s?.totalIncome), icon: Wallet, tone: 'pink' },
    { label: 'Total Pengeluaran', value: formatCurrency(s?.totalExpense), icon: TrendingDown, tone: 'blue' },
  ];

  const monthlyData = data?.charts.monthly || [];
  const regionData = data?.charts.byRegion || [];
  const topServices = data?.charts.topServices || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-dc-text">Dashboard Utama</h1>
          <p className="text-xs text-dc-text-muted mt-0.5">
            Pusat informasi kondisi bisnis dan operasional Dampingcare berdasarkan data database terkini.
          </p>
        </div>
      </div>

      {/* 9 Statistik Utama */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          const isPink = k.tone === 'pink';
          return (
            <div key={k.label} className="bg-white border border-dc-border rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-dc-text-muted">{k.label}</span>
                <div
                  className={`p-1.5 rounded-lg ${
                    isPink ? 'bg-dc-pink-light text-dc-pink-strong' : 'bg-dc-blue-light text-dc-blue-strong'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-lg font-bold text-dc-text tabular-nums truncate">{k.value}</div>
            </div>
          );
        })}
      </div>

      {/* Grafik Visualisasi */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-dc-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-dc-text mb-3">Booking per Bulan &amp; Pertumbuhan Bisnis</h2>
          {monthlyData.length === 0 ? (
            <EmptyState
              title="Belum ada data bulanan"
              description="Grafik terisi otomatis setelah data booking tercatat."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EAF0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7B8492' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7B8492' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="bookings" name="Jumlah Booking" stroke="#E88BB5" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-dc-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-dc-text mb-3">Pendapatan &amp; Pengeluaran</h2>
          {monthlyData.length === 0 ? (
            <EmptyState
              title="Belum ada transaksi keuangan"
              description="Tambahkan transaksi di modul Keuangan untuk melihat grafik arus kas."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EAF0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7B8492' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#7B8492' }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0))} />
                  <Area type="monotone" dataKey="income" name="Pendapatan" stroke="#E88BB5" fill="#FCE8F1" strokeWidth={2} />
                  <Area type="monotone" dataKey="expense" name="Pengeluaran" stroke="#65A9DC" fill="#E7F3FC" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-dc-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-dc-text mb-3">Booking per Wilayah</h2>
          {regionData.every((r) => r.bookings === 0) ? (
            <EmptyState
              title="Belum ada booking per wilayah"
              description="Distribusi booking antarwilayah tampil otomatis saat booking dibuat."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EAF0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#7B8492' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7B8492' }} />
                  <Tooltip />
                  <Bar dataKey="bookings" name="Booking" fill="#65A9DC" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-dc-border rounded-xl p-5">
          <h2 className="text-sm font-semibold text-dc-text mb-3">Layanan Paling Banyak Digunakan</h2>
          {topServices.length === 0 ? (
            <EmptyState
              title="Belum ada data penggunaan layanan"
              description="Data layanan populer dihitung otomatis dari riwayat booking."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topServices} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EAF0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#7B8492' }} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11, fill: '#30343B' }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Digunakan" fill="#E88BB5" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Informasi Operasional */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-dc-border rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-dc-text">Booking Terbaru &amp; Jadwal Pendampingan</h2>
            <button onClick={() => onNavigate('bookings')} className="text-xs font-medium text-dc-blue-strong hover:underline">
              Buka Booking
            </button>
          </div>
          {!data?.operational.recentBookings.length ? (
            <EmptyState
              title="Belum ada booking"
              description="Catat permintaan layanan baru melalui modul Booking & Penjadwalan."
            />
          ) : (
            <div className="divide-y divide-dc-border">
              {data.operational.recentBookings.map((b: any) => (
                <div key={b.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-dc-text truncate">
                      <span className="font-mono text-xs mr-2 text-dc-text-muted">{b.booking_code}</span>
                      {b.client?.full_name || 'Klien'}
                    </div>
                    <div className="text-xs text-dc-text-muted mt-0.5">
                      {b.service?.name || 'Layanan'} · {b.region?.name || '-'} · {formatDate(b.execution_date)}
                    </div>
                  </div>
                  <StatusLabel label={b.status} tone={getBookingStatusTone(b.status)} />
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-dc-border">
            <h3 className="text-xs font-semibold text-dc-text mb-3">Ringkasan Aktivitas per Wilayah</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {data?.operational.regionSummary.map((reg) => (
                <button
                  key={reg.id}
                  onClick={() => onNavigate('regions')}
                  className="text-left p-3 rounded-lg border border-dc-border hover:bg-dc-surface transition-colors"
                >
                  <div className="text-xs font-semibold text-dc-text">{reg.name}</div>
                  <div className="text-[11px] text-dc-text-muted mt-1 tabular-nums">
                    {reg.bookings} booking · {formatCurrency(reg.income)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {/* Ketersediaan Tim */}
          <div className="bg-white border border-dc-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-dc-text">Ketersediaan Tim Aktif</h2>
              <button onClick={() => onNavigate('team')} className="text-xs font-medium text-dc-blue-strong hover:underline">
                Kelola
              </button>
            </div>
            {!data?.operational.teamAvailability.length ? (
              <p className="text-xs text-dc-text-muted">Belum ada anggota tim aktif terdaftar.</p>
            ) : (
              <div className="space-y-2.5">
                {data.operational.teamAvailability.slice(0, 5).map((t) => (
                  <div key={t.id} className="flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-dc-text truncate">{t.full_name}</div>
                      <div className="text-dc-text-muted truncate">{t.member_category} · {t.worker_type}</div>
                    </div>
                    <StatusLabel
                      label={t.availability === 'tersedia' ? 'Tersedia' : t.availability === 'bertugas' ? 'Bertugas' : 'Libur'}
                      tone={t.availability === 'tersedia' ? 'success' : t.availability === 'bertugas' ? 'blue' : 'neutral'}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tugas / Proyek Belum Selesai */}
          <div className="bg-white border border-dc-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-dc-text">Tugas &amp; Proyek Aktif</h2>
              <button onClick={() => onNavigate('projects')} className="text-xs font-medium text-dc-blue-strong hover:underline">
                Lihat
              </button>
            </div>
            {!data?.operational.pendingTasks.length ? (
              <p className="text-xs text-dc-text-muted">Tidak ada proyek atau tugas aktif yang tertunda.</p>
            ) : (
              <div className="space-y-2">
                {data.operational.pendingTasks.map((p) => (
                  <div key={p.id} className="text-xs flex items-center justify-between gap-2 py-1 border-b border-dc-border last:border-b-0">
                    <span className="font-medium text-dc-text truncate">{p.name}</span>
                    <span className="text-dc-text-muted shrink-0">{p.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Aktivitas Admin Terbaru */}
          <div className="bg-white border border-dc-border rounded-xl p-5">
            <h2 className="text-sm font-semibold text-dc-text mb-3">Aktivitas Admin Terbaru</h2>
            {!data?.operational.recentActivities.length ? (
              <p className="text-xs text-dc-text-muted">Belum ada log aktivitas tercatat.</p>
            ) : (
              <div className="space-y-2.5">
                {data.operational.recentActivities.slice(0, 5).map((act) => (
                  <div key={act.id} className="text-xs pb-2 border-b border-dc-border last:border-b-0 last:pb-0">
                    <div className="font-medium text-dc-text">{act.user_name} · {act.action}</div>
                    <div className="text-dc-text-muted mt-0.5">{act.module} · {formatDateTime(act.created_at)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
