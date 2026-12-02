import { AppPageId } from '../types/database';
import { listCollection } from './firestoreCrud';

export interface SearchResultItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  targetPage: AppPageId;
  entityId?: string;
}

const MENU_ITEMS: Array<{ id: AppPageId; title: string; keywords: string }> = [
  { id: 'dashboard', title: 'Dashboard', keywords: 'ringkasan statistik grafik utama' },
  { id: 'regions', title: 'Manajemen Wilayah', keywords: 'solo sukoharjo karanganyar sragen boyolali klaten jogja regional' },
  { id: 'admins', title: 'Manajemen Admin', keywords: 'admin founder hak akses' },
  { id: 'team', title: 'Manajemen Tim', keywords: 'nakes non-nakes pelaksana koordinator anggota' },
  { id: 'clients', title: 'Data Klien', keywords: 'pasien pelanggan keluarga kontak' },
  { id: 'services', title: 'Manajemen Layanan', keywords: 'tarif durasi igd rumah sakit lansia anak' },
  { id: 'bookings', title: 'Booking & Penjadwalan', keywords: 'jadwal pesanan kalender penugasan monthly planner google calendar' },
  { id: 'operations', title: 'Operasional', keywords: 'lapangan tugas ketersediaan kendala evaluasi' },
  { id: 'finance', title: 'Keuangan', keywords: 'pemasukan pengeluaran kas laba rugi transaksi' },
  { id: 'marketing', title: 'Media Sosial & Marketing', keywords: 'caption ide konten planner ig tiktok facebook threads' },
  { id: 'projects', title: 'Proyek & Kerja Sama', keywords: 'kolaborasi proyek kerjasama instansi komunitas' },
  { id: 'documents', title: 'Dokumen & SOP', keywords: 'formulir arsip ketentuan sop' },
  { id: 'analytics', title: 'Analitik & Laporan', keywords: 'ekspor pdf excel evaluasi laporan' },
  { id: 'notes', title: 'Catatan', keywords: 'notes rapat evaluasi penting' },
  { id: 'help', title: 'Pusat Bantuan', keywords: 'panduan bantuan pwa install' },
  { id: 'settings', title: 'Pengaturan', keywords: 'profil akses konfigurasi database' },
];

export async function performGlobalSearch(queryText: string): Promise<SearchResultItem[]> {
  const q = queryText.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResultItem[] = [];

  MENU_ITEMS.forEach((m) => {
    if (m.title.toLowerCase().includes(q) || m.keywords.includes(q)) {
      results.push({
        id: `menu-${m.id}`,
        category: 'Menu & Fitur',
        title: m.title,
        subtitle: 'Navigasi langsung ke modul',
        targetPage: m.id,
      });
    }
  });

  const [
    regions, admins, team, clients, services, bookings,
    transactions, projects, partners, documents, captions, notes, ideas, templates,
  ] = await Promise.all([
    listCollection<any>('regions'),
    listCollection<any>('admins'),
    listCollection<any>('team_members'),
    listCollection<any>('clients'),
    listCollection<any>('services'),
    listCollection<any>('bookings'),
    listCollection<any>('transactions'),
    listCollection<any>('projects'),
    listCollection<any>('partners'),
    listCollection<any>('documents'),
    listCollection<any>('captions'),
    listCollection<any>('notes'),
    listCollection<any>('content_ideas'),
    listCollection<any>('content_templates'),
  ]);

  const match = (val?: string) => (val || '').toLowerCase().includes(q);

  regions.filter((r) => match(r.name) || match(r.code)).slice(0, 5).forEach((r) =>
    results.push({ id: r.id, category: 'Wilayah', title: r.name, subtitle: `Kode ${r.code} · ${r.status}`, targetPage: 'regions', entityId: r.id })
  );
  admins.filter((a) => match(a.full_name) || match(a.email) || match(a.nickname)).slice(0, 5).forEach((a) =>
    results.push({ id: a.id, category: 'Admin', title: a.full_name, subtitle: a.position || a.email, targetPage: 'admins', entityId: a.id })
  );
  team.filter((t) => match(t.full_name) || match(t.member_category) || match(t.nickname)).slice(0, 5).forEach((t) =>
    results.push({ id: t.id, category: 'Tim', title: t.full_name, subtitle: `${t.member_category} · ${t.worker_type}`, targetPage: 'team', entityId: t.id })
  );
  clients.filter((c) => match(c.full_name) || match(c.whatsapp)).slice(0, 5).forEach((c) =>
    results.push({ id: c.id, category: 'Klien', title: c.full_name, subtitle: c.whatsapp, targetPage: 'clients', entityId: c.id })
  );
  services.filter((s) => match(s.name) || match(s.category)).slice(0, 5).forEach((s) =>
    results.push({ id: s.id, category: 'Layanan', title: s.name, subtitle: s.category, targetPage: 'services', entityId: s.id })
  );
  bookings.filter((b) => match(b.booking_code) || match(b.service_location) || match(b.status)).slice(0, 6).forEach((b) =>
    results.push({ id: b.id, category: 'Booking', title: b.booking_code, subtitle: `${b.service_location} · ${b.status}`, targetPage: 'bookings', entityId: b.id })
  );
  transactions.filter((tr) => match(tr.description) || match(tr.category)).slice(0, 5).forEach((tr) =>
    results.push({ id: tr.id, category: 'Transaksi', title: tr.description, subtitle: `${tr.type} · Rp ${Number(tr.amount).toLocaleString('id-ID')}`, targetPage: 'finance', entityId: tr.id })
  );
  projects.filter((p) => match(p.name) || match(p.project_type)).slice(0, 4).forEach((p) =>
    results.push({ id: p.id, category: 'Proyek', title: p.name, subtitle: p.project_type, targetPage: 'projects', entityId: p.id })
  );
  partners.filter((pt) => match(pt.name) || match(pt.partner_type) || match(pt.contact_person)).slice(0, 4).forEach((pt) =>
    results.push({ id: pt.id, category: 'Kolaborasi', title: pt.name, subtitle: pt.partner_type, targetPage: 'projects', entityId: pt.id })
  );
  documents.filter((d) => match(d.title) || match(d.category) || match(d.file_name)).slice(0, 4).forEach((d) =>
    results.push({ id: d.id, category: 'Dokumen & SOP', title: d.title, subtitle: d.category, targetPage: 'documents', entityId: d.id })
  );
  captions.filter((cp) => match(cp.title) || match(cp.content)).slice(0, 4).forEach((cp) =>
    results.push({ id: cp.id, category: 'Bank Caption', title: cp.title, subtitle: cp.category, targetPage: 'marketing', entityId: cp.id })
  );
  notes.filter((n) => match(n.title) || match(n.content)).slice(0, 4).forEach((n) =>
    results.push({ id: n.id, category: 'Catatan', title: n.title, subtitle: n.category, targetPage: 'notes', entityId: n.id })
  );
  ideas.filter((i) => match(i.title) || match(i.description)).slice(0, 4).forEach((i) =>
    results.push({ id: i.id, category: 'Ide Konten', title: i.title, subtitle: i.platform, targetPage: 'marketing', entityId: i.id })
  );
  templates.filter((tp) => match(tp.name) || match(tp.body)).slice(0, 4).forEach((tp) =>
    results.push({ id: tp.id, category: 'Template Konten', title: tp.name, subtitle: tp.category, targetPage: 'marketing', entityId: tp.id })
  );

  return results;
}
