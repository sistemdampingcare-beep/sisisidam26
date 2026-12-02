import { ensureInitialRegions, listCollection } from './firestoreCrud';
import {
  ActivityLog, AdminRecord, Booking, Client, NotificationRecord,
  ProjectItem, Region, ServiceItem, TeamMember, Transaction,
} from '../types/database';

export async function fetchDashboardData() {
  await ensureInitialRegions();

  const [
    regions,
    admins,
    team,
    clients,
    services,
    bookings,
    transactions,
    activities,
    notifications,
    projects,
  ] = await Promise.all([
    listCollection<Region>('regions', 'name', false),
    listCollection<AdminRecord>('admins'),
    listCollection<TeamMember>('team_members'),
    listCollection<Client>('clients'),
    listCollection<ServiceItem>('services'),
    listCollection<Booking>('bookings'),
    listCollection<Transaction>('transactions'),
    listCollection<ActivityLog>('activity_logs'),
    listCollection<NotificationRecord>('notifications'),
    listCollection<ProjectItem>('projects'),
  ]);

  const regionMap = new Map(regions.map((r) => [r.id, r]));
  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const serviceMap = new Map(services.map((s) => [s.id, s]));

  const enrichedBookings = bookings.map((b) => ({
    ...b,
    client: clientMap.get(b.client_id),
    region: regionMap.get(b.region_id),
    service: serviceMap.get(b.service_id),
  }));

  const activeBookings = enrichedBookings.filter((b) =>
    [
      'Permintaan Masuk',
      'Menunggu Konfirmasi',
      'Menunggu Pembayaran',
      'Menunggu Pelaksana',
      'Terjadwal',
      'Sedang Berlangsung',
    ].includes(b.status)
  );
  const completedBookings = enrichedBookings.filter((b) => b.status === 'Selesai');

  const totalIncome = transactions
    .filter((t) => t.type === 'pemasukan')
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'pengeluaran')
    .reduce((s, t) => s + Number(t.amount || 0), 0);

  const monthlyMap: Record<
    string,
    { month: string; bookings: number; income: number; expense: number; net: number }
  > = {};

  enrichedBookings.forEach((b) => {
    const key = b.execution_date?.slice(0, 7);
    if (!key) return;
    if (!monthlyMap[key]) monthlyMap[key] = { month: key, bookings: 0, income: 0, expense: 0, net: 0 };
    monthlyMap[key].bookings += 1;
  });

  transactions.forEach((t) => {
    const key = t.transaction_date?.slice(0, 7);
    if (!key) return;
    if (!monthlyMap[key]) monthlyMap[key] = { month: key, bookings: 0, income: 0, expense: 0, net: 0 };
    if (t.type === 'pemasukan') monthlyMap[key].income += Number(t.amount || 0);
    else monthlyMap[key].expense += Number(t.amount || 0);
    monthlyMap[key].net = monthlyMap[key].income - monthlyMap[key].expense;
  });

  const regionStats = regions.map((r) => ({
    id: r.id,
    name: r.name,
    status: r.status,
    bookings: enrichedBookings.filter((b) => b.region_id === r.id).length,
    income: transactions
      .filter((t) => t.region_id === r.id && t.type === 'pemasukan')
      .reduce((s, t) => s + Number(t.amount || 0), 0),
    expense: transactions
      .filter((t) => t.region_id === r.id && t.type === 'pengeluaran')
      .reduce((s, t) => s + Number(t.amount || 0), 0),
  }));

  const serviceCountMap: Record<string, number> = {};
  enrichedBookings.forEach((b) => {
    const sName = b.service?.name || 'Layanan Lainnya';
    serviceCountMap[sName] = (serviceCountMap[sName] || 0) + 1;
  });

  const topServices = Object.entries(serviceCountMap)
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  return {
    stats: {
      totalRegions: regions.length,
      totalAdmins: admins.filter((a) => a.is_active !== false).length,
      totalTeam: team.filter((t) => t.membership_status === 'aktif').length,
      totalClients: clients.length,
      totalBookings: enrichedBookings.length,
      activeBookings: activeBookings.length,
      completedBookings: completedBookings.length,
      totalIncome,
      totalExpense,
    },
    charts: {
      monthly: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)),
      byRegion: regionStats,
      topServices,
    },
    operational: {
      recentBookings: enrichedBookings.slice(0, 5),
      upcomingSchedules: enrichedBookings
        .filter((b) => ['Terjadwal', 'Sedang Berlangsung'].includes(b.status))
        .slice(0, 5),
      teamAvailability: team.filter((t) => t.membership_status === 'aktif'),
      recentActivities: activities.slice(0, 8),
      importantNotifications: notifications.filter((n) => !n.is_read).slice(0, 6),
      pendingTasks: projects.filter((p) => p.status !== 'selesai').slice(0, 5),
      regionSummary: regionStats,
    },
  };
}
