import React, { useEffect, useState } from 'react';
import {
  Settings,
  Save,
  Shield,
  Database,
  Bell,
  MapPin,
  BriefcaseMedical,
  ShieldCheck,
  Clock,
  Smartphone,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { ActivityLog, AppPageId, SystemSetting } from '../types/database';
import {
  db,
  firebaseProjectId,
  firestoreDatabaseId,
  FOUNDER_GMAIL,
  testConnection,
} from '../lib/firebase';
import { listCollection, setDocument } from '../services/firestoreCrud';
import { logActivity } from '../services/activityService';
import { Button } from '../components/ui/Button';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { formatDateTime } from '../lib/formatters';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

interface SettingsPageProps {
  onNavigate?: (page: AppPageId) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isFounder = user?.role === 'founder';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const [form, setForm] = useState({
    company_name: 'Dampingcare',
    tagline: 'Integrated Business & Operational Management System',
    primary_email: FOUNDER_GMAIL,
    whatsapp_center: '',
    headquarters: 'Solo Raya & Yogyakarta',
    notify_new_booking: true,
    notify_status_change: true,
    notify_transactions: true,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [settingSnap, activityList, ok] = await Promise.all([
        getDoc(doc(db, 'settings', 'main')),
        listCollection<ActivityLog>('activity_logs', 'created_at', true),
        testConnection(),
      ]);

      if (settingSnap.exists()) {
        const d = settingSnap.data() as Partial<SystemSetting>;
        setForm({
          company_name: d.company_name || 'Dampingcare',
          tagline: d.tagline || 'Integrated Business & Operational Management System',
          primary_email: d.primary_email || FOUNDER_GMAIL,
          whatsapp_center: d.whatsapp_center || '',
          headquarters: d.headquarters || 'Solo Raya & Yogyakarta',
          notify_new_booking: d.notify_new_booking ?? true,
          notify_status_change: d.notify_status_change ?? true,
          notify_transactions: d.notify_transactions ?? true,
        });
      }
      setLogs(activityList.slice(0, 12));
      setDbConnected(ok);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFounder) {
      return showToast('Hanya akun Founder yang berhak mengubah pengaturan sistem.', 'error');
    }
    if (!form.company_name.trim() || !form.primary_email.trim()) {
      return showToast('Nama perusahaan dan email utama wajib diisi.', 'error');
    }

    setSaving(true);
    try {
      await setDocument('settings', 'main', {
        company_name: form.company_name.trim(),
        tagline: form.tagline.trim(),
        primary_email: form.primary_email.trim(),
        whatsapp_center: form.whatsapp_center.trim(),
        headquarters: form.headquarters.trim(),
        notify_new_booking: form.notify_new_booking,
        notify_status_change: form.notify_status_change,
        notify_transactions: form.notify_transactions,
      });

      await logActivity({
        userId: user?.uid,
        userName: user?.full_name || 'Founder',
        action: 'Memperbarui profil organisasi dan preferensi sistem',
        module: 'Pengaturan',
        entityId: 'main',
      });

      showToast('Pengaturan sistem berhasil disimpan.', 'success');
      loadData();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-dc-text">Pengaturan Sistem</h1>
        <p className="text-xs text-dc-text-muted">
          Konfigurasi profil Dampingcare, preferensi notifikasi, hak akses peran, dan status koneksi Firebase.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Profil Perusahaan & Preferensi */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white border border-dc-border rounded-xl p-5 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-dc-border pb-3">
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-dc-pink-strong" />
              <h2 className="text-sm font-bold text-dc-text">Identitas Bisnis &amp; Operasional</h2>
            </div>
            {!isFounder && (
              <span className="text-[11px] font-medium text-dc-text-muted">Mode Baca (Khusus Founder)</span>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-10 bg-dc-surface rounded-lg animate-pulse" />
              <div className="h-10 bg-dc-surface rounded-lg animate-pulse" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-dc-text mb-1">Nama Organisasi *</label>
                  <input
                    required
                    disabled={!isFounder}
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    className="w-full text-sm border border-dc-border rounded-lg px-3 py-2 disabled:bg-dc-surface"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-dc-text mb-1">Email Resmi *</label>
                  <input
                    required
                    type="email"
                    disabled={!isFounder}
                    value={form.primary_email}
                    onChange={(e) => setForm({ ...form, primary_email: e.target.value })}
                    className="w-full text-sm border border-dc-border rounded-lg px-3 py-2 disabled:bg-dc-surface"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-dc-text mb-1">Tagline Sistem</label>
                  <input
                    disabled={!isFounder}
                    value={form.tagline}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    className="w-full text-sm border border-dc-border rounded-lg px-3 py-2 disabled:bg-dc-surface"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-dc-text mb-1">WhatsApp Center</label>
                  <input
                    disabled={!isFounder}
                    value={form.whatsapp_center}
                    onChange={(e) => setForm({ ...form, whatsapp_center: e.target.value })}
                    placeholder="08xxxxxxxxxx"
                    className="w-full text-sm border border-dc-border rounded-lg px-3 py-2 disabled:bg-dc-surface"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-dc-text mb-1">Kantor / Pusat Wilayah</label>
                  <input
                    disabled={!isFounder}
                    value={form.headquarters}
                    onChange={(e) => setForm({ ...form, headquarters: e.target.value })}
                    className="w-full text-sm border border-dc-border rounded-lg px-3 py-2 disabled:bg-dc-surface"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-dc-border space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-dc-text">
                  <Bell className="w-3.5 h-3.5 text-dc-blue-strong" />
                  <span>Preferensi Notifikasi Internal</span>
                </div>
                <div className="space-y-2">
                  {[
                    { key: 'notify_new_booking' as const, label: 'Notifikasi saat ada booking baru masuk' },
                    { key: 'notify_status_change' as const, label: 'Notifikasi perubahan status operasional' },
                    { key: 'notify_transactions' as const, label: 'Notifikasi pencatatan transaksi keuangan' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 text-xs text-dc-text cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        disabled={!isFounder}
                        checked={form[item.key]}
                        onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
                        className="rounded border-dc-border"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {isFounder && (
                <div className="flex justify-end pt-2">
                  <Button type="submit" loading={saving} icon={<Save className="w-3.5 h-3.5" />}>
                    Simpan Pengaturan
                  </Button>
                </div>
              )}
            </>
          )}
        </form>

        {/* Kolom Kanan: Info Akses, Database & Pintasan */}
        <div className="space-y-4">
          <div className="bg-white border border-dc-border rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-dc-text">
              <Shield className="w-4 h-4 text-dc-pink-strong" />
              <span>Akun &amp; Peran Aktif</span>
            </div>
            <div className="text-xs space-y-1.5 bg-dc-surface p-3 rounded-lg border border-dc-border">
              <div className="font-semibold text-dc-text">{user?.full_name}</div>
              <div className="text-dc-text-muted truncate">{user?.email}</div>
              <div className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-[#a84673]">
                Peran: {user?.role === 'founder' ? 'Founder (Akses Penuh)' : 'Admin Operasional'}
              </div>
            </div>
          </div>

          <div className="bg-white border border-dc-border rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-dc-text">
              <Database className="w-4 h-4 text-dc-blue-strong" />
              <span>Koneksi Firebase</span>
            </div>
            <div className="text-xs space-y-1.5 text-dc-text-muted">
              <div className="flex justify-between gap-2">
                <span>Status</span>
                <span className={dbConnected ? 'text-dc-success font-semibold' : 'text-dc-warning font-semibold'}>
                  {dbConnected === null ? 'Memeriksa...' : dbConnected ? 'Terhubung' : 'Offline / Terbatas'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Project</span>
                <span className="font-mono text-[11px] text-dc-text truncate max-w-[160px]">
                  {firebaseProjectId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Database</span>
                <span className="font-mono text-[11px] text-dc-text truncate max-w-[160px]">
                  {firestoreDatabaseId}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-dc-border rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-dc-text">
              <Smartphone className="w-4 h-4 text-dc-pink-strong" />
              <span>Aplikasi PWA SISDAM</span>
            </div>
            <p className="text-xs text-dc-text-muted leading-relaxed">
              Instal SISDAM pada perangkat seluler atau desktop untuk membuka sistem lebih cepat.
            </p>
            <PWAInstallButton />
          </div>

          {onNavigate && (
            <div className="bg-white border border-dc-border rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-dc-text mb-1">Akses Cepat Master Data</div>
              <button
                onClick={() => onNavigate('regions')}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-dc-text hover:bg-dc-surface border border-dc-border"
              >
                <MapPin className="w-3.5 h-3.5 text-dc-blue-strong" /> Pengaturan Wilayah Operasional
              </button>
              <button
                onClick={() => onNavigate('services')}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-dc-text hover:bg-dc-surface border border-dc-border"
              >
                <BriefcaseMedical className="w-3.5 h-3.5 text-dc-pink-strong" /> Pengaturan Tarif &amp; Layanan
              </button>
              <button
                onClick={() => onNavigate('admins')}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-dc-text hover:bg-dc-surface border border-dc-border"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-dc-blue-strong" /> Kelola Hak Akses Admin
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Log Aktivitas Terbaru */}
      <div className="bg-white border border-dc-border rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-dc-border flex items-center gap-2">
          <Clock className="w-4 h-4 text-dc-blue-strong" />
          <h2 className="text-sm font-bold text-dc-text">Log Aktivitas Sistem Terbaru</h2>
        </div>
        {!logs.length ? (
          <div className="p-6 text-center text-xs text-dc-text-muted">Belum ada riwayat aktivitas tercatat.</div>
        ) : (
          <div className="divide-y divide-dc-border">
            {logs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-dc-text">{log.user_name}</span>{' '}
                  <span className="text-dc-text-muted">· {log.module} — </span>
                  <span className="text-dc-text">{log.action}</span>
                </div>
                <span className="text-[11px] text-dc-text-muted tabular-nums shrink-0">
                  {formatDateTime(log.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
