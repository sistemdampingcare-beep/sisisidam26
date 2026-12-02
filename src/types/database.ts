export type AppPageId =
  | 'dashboard'
  | 'regions'
  | 'admins'
  | 'team'
  | 'clients'
  | 'services'
  | 'bookings'
  | 'operations'
  | 'finance'
  | 'marketing'
  | 'projects'
  | 'documents'
  | 'analytics'
  | 'notes'
  | 'help'
  | 'settings';

export type BookingStatus =
  | 'Permintaan Masuk'
  | 'Menunggu Konfirmasi'
  | 'Menunggu Pembayaran'
  | 'Menunggu Pelaksana'
  | 'Terjadwal'
  | 'Sedang Berlangsung'
  | 'Selesai'
  | 'Dibatalkan';

export type PaymentStatus = 'belum_bayar' | 'dp' | 'lunas' | 'refund';

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  full_name: string;
  role: 'founder' | 'admin';
  photo_url?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Region {
  id: string;
  code: string;
  name: string;
  status: 'aktif' | 'nonaktif';
  coordinator_name?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface AdminRecord {
  id: string;
  full_name: string;
  nickname?: string;
  whatsapp: string;
  email: string;
  region_id?: string;
  position: string;
  joined_at?: string;
  is_active: boolean;
  access_level: 'founder' | 'admin_utama' | 'admin_regional';
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface TeamMember {
  id: string;
  full_name: string;
  nickname?: string;
  phone: string;
  email?: string;
  region_id?: string;
  member_category: string;
  education_background?: string;
  worker_type: 'Nakes' | 'Non-Nakes';
  membership_status: 'aktif' | 'cuti' | 'nonaktif';
  availability: 'tersedia' | 'bertugas' | 'tidak_tersedia';
  joined_at?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Client {
  id: string;
  full_name: string;
  whatsapp: string;
  region_id?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  admin_notes?: string;
  registered_at?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  description?: string;
  terms?: string;
  duration_hours: number;
  base_rate: number;
  available_region_ids?: string[];
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface BookingAssignment {
  id: string;
  booking_id: string;
  team_member_id: string;
  role_in_task?: string;
  assignment_status: 'ditugaskan' | 'diterima' | 'selesai' | 'batal';
  executor_fee?: number;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Booking {
  id: string;
  booking_code: string;
  request_date?: string;
  client_id: string;
  region_id: string;
  service_id: string;
  service_location: string;
  execution_date: string;
  start_time?: string;
  end_time?: string;
  duration_hours?: number;
  service_fee?: number;
  transport_fee?: number;
  total_fee?: number;
  payment_status?: PaymentStatus;
  status: BookingStatus;
  field_notes?: string;
  operational_issue?: string;
  service_evaluation?: string;
  notes?: string;
  google_calendar_event_id?: string;
  google_calendar_html_link?: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Transaction {
  id: string;
  type: 'pemasukan' | 'pengeluaran';
  category: string;
  transaction_date: string;
  amount: number;
  payment_method: string;
  proof_url?: string;
  booking_id?: string;
  region_id?: string;
  description: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SocialAccount {
  id: string;
  account_name: string;
  username: string;
  profile_url?: string;
  email?: string;
  region_id?: string;
  platform: 'Instagram' | 'Threads' | 'Facebook' | 'TikTok';
  status: 'aktif' | 'nonaktif';
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Caption {
  id: string;
  title: string;
  content: string;
  category: string;
  is_favorite?: boolean;
  history?: Array<{ edited_at: string; summary: string }>;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ContentIdea {
  id: string;
  title: string;
  description?: string;
  visual_concept?: string;
  platform: string;
  target_audience?: string;
  region_id?: string;
  reference_url?: string;
  status: 'ide' | 'proses' | 'siap' | 'terbit';
  created_at?: string;
  updated_at?: string;
}

export interface ContentPlanner {
  id: string;
  publish_date: string;
  platform: string;
  region_id?: string;
  title: string;
  caption_text?: string;
  pic_name?: string;
  status: 'konsep' | 'revisi' | 'terjadwal' | 'dipublikasikan';
  created_at?: string;
  updated_at?: string;
}

export interface ContentTemplate {
  id: string;
  name: string;
  category: string;
  body: string;
  created_at?: string;
  updated_at?: string;
}

export interface SocialAnalytics {
  id: string;
  social_account_id: string;
  recorded_date: string;
  followers_count: number;
  followers_growth?: number;
  posts_count?: number;
  engagement_rate?: number;
  top_content_note?: string;
  data_source: 'input_manual' | 'api_resmi';
  created_at?: string;
  updated_at?: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  category: string;
  tags?: string[];
  is_pinned?: boolean;
  is_favorite?: boolean;
  is_archived?: boolean;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  project_type: string;
  description?: string;
  pic_name: string;
  start_date?: string;
  target_date?: string;
  status: 'perencanaan' | 'berjalan' | 'ditunda' | 'selesai';
  priority: 'rendah' | 'sedang' | 'tinggi' | 'kritis';
  notes?: string;
  supporting_doc_url?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PartnerItem {
  id: string;
  name: string;
  partner_type: string;
  region_id?: string;
  contact_person?: string;
  contact_phone?: string;
  status: 'prospek' | 'aktif' | 'nonaktif';
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  category: string;
  file_url?: string;
  file_name: string;
  file_size_bytes?: number;
  is_archived?: boolean;
  uploaded_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  type: 'booking' | 'jadwal' | 'keuangan' | 'tugas' | 'sistem';
  related_entity?: string;
  related_id?: string;
  is_read: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ActivityLog {
  id: string;
  user_id?: string;
  user_name: string;
  action: string;
  module: string;
  entity_id?: string;
  details?: string;
  created_at?: string;
}

export interface SystemSetting {
  id: string;
  company_name: string;
  tagline?: string;
  primary_email: string;
  whatsapp_center?: string;
  headquarters?: string;
  notify_new_booking?: boolean;
  notify_status_change?: boolean;
  notify_transactions?: boolean;
  updated_at?: string;
}
