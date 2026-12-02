import React from 'react';
import {
  HelpCircle,
  Smartphone,
  Search,
  CalendarCheck,
  Wallet,
  ShieldCheck,
  Megaphone,
  FileText,
  ArrowRight,
  Share,
  PlusSquare,
  Download,
} from 'lucide-react';
import { AppPageId } from '../types/database';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { FOUNDER_GMAIL } from '../lib/firebase';

interface HelpPageProps {
  onNavigate?: (page: AppPageId) => void;
}

export const HelpPage: React.FC<HelpPageProps> = ({ onNavigate }) => {
  const modules = [
    {
      title: 'Alur Booking & Operasional',
      desc: 'Catat permintaan masuk, tetapkan layanan & wilayah, tugaskan pelaksana di Operasional, lalu pantau status hingga Selesai.',
      icon: CalendarCheck,
      page: 'bookings' as AppPageId,
    },
    {
      title: 'Keuangan & Pembayaran',
      desc: 'Catat pemasukan booking maupun pengeluaran operasional serta ekspor rekap laporan Excel untuk evaluasi bulanan.',
      icon: Wallet,
      page: 'finance' as AppPageId,
    },
    {
      title: 'Hak Akses & Keamanan Admin',
      desc: `Akun utama ${FOUNDER_GMAIL} bertindak sebagai Founder. Admin tambahan wajib didaftarkan email Google aktifnya di Manajemen Admin.`,
      icon: ShieldCheck,
      page: 'admins' as AppPageId,
    },
    {
      title: 'Media Sosial & Bank Konten',
      desc: 'Kelola akun Instagram, TikTok, Threads, bank caption, jadwal konten, serta metrik pertumbuhan followers tiap wilayah.',
      icon: Megaphone,
      page: 'marketing' as AppPageId,
    },
    {
      title: 'Dokumen & SOP',
      desc: 'Unggah standar operasional (SOP), formulir, dan perjanjian kerja sama agar seluruh tim mengakses versi terbaru.',
      icon: FileText,
      page: 'documents' as AppPageId,
    },
    {
      title: 'Pencarian Global (Ctrl+K / Cmd+K)',
      desc: 'Gunakan pintasan Ctrl+K (Windows) atau Cmd+K (Mac) untuk mencari klien, kode booking, tim, dokumen, dan catatan secara instan.',
      icon: Search,
      page: 'dashboard' as AppPageId,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-dc-text">Pusat Bantuan</h1>
        <p className="text-xs text-dc-text-muted">
          Panduan operasional Dampingcare System dan cara instalasi aplikasi SISDAM di iOS &amp; Android.
        </p>
      </div>

      {/* Panduan Instalasi PWA SISDAM */}
      <div className="bg-white border border-dc-border rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-dc-border">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-dc-pink-light text-[#a84673] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-dc-text">Instal Aplikasi PWA SISDAM</h2>
              <p className="text-xs text-dc-text-muted mt-0.5">
                Pasang SISDAM di layar utama perangkat iOS, Android, atau Desktop untuk akses cepat tanpa tab browser.
              </p>
            </div>
          </div>
          <PWAInstallButton />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-dc-surface border border-dc-border space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-dc-text">
              <Download className="w-4 h-4 text-dc-blue-strong" />
              <span>Android (Google Chrome / Edge)</span>
            </div>
            <ol className="text-xs text-dc-text-muted space-y-1.5 list-decimal pl-4 leading-relaxed">
              <li>Buka aplikasi Dampingcare System melalui Google Chrome.</li>
              <li>Ketuk tombol <strong>Instal SISDAM</strong> di header atau ketuk menu titik tiga di kanan atas Chrome.</li>
              <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>, lalu konfirmasi <strong>Instal</strong>.</li>
            </ol>
          </div>

          <div className="p-4 rounded-xl bg-dc-surface border border-dc-border space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-dc-text">
              <Share className="w-4 h-4 text-dc-pink-strong" />
              <span>iOS iPhone / iPad (Safari)</span>
            </div>
            <ol className="text-xs text-dc-text-muted space-y-1.5 list-decimal pl-4 leading-relaxed">
              <li>Buka aplikasi menggunakan browser <strong>Safari</strong> di iPhone atau iPad.</li>
              <li>
                Ketuk ikon <strong>Bagikan (Share)</strong> <Share className="w-3 h-3 inline text-dc-blue-strong" /> pada bilah menu Safari.
              </li>
              <li>
                Gulir ke bawah dan pilih <strong>Tambah ke Layar Utama</strong>{' '}
                <PlusSquare className="w-3 h-3 inline text-dc-pink-strong" />, lalu ketuk <strong>Tambah</strong>.
              </li>
            </ol>
          </div>
        </div>
      </div>

      {/* Panduan Modul Utama */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {modules.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.title}
              className="bg-white border border-dc-border rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-dc-blue-light text-dc-blue-strong flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-dc-text">{m.title}</h3>
                </div>
                <p className="text-xs text-dc-text-muted mt-2.5 leading-relaxed">{m.desc}</p>
              </div>
              {onNavigate && (
                <button
                  onClick={() => onNavigate(m.page)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-dc-pink-strong hover:underline w-fit"
                >
                  Buka modul <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-dc-blue-light/50 border border-[#c4e1f9] rounded-xl p-4 flex items-start gap-3">
        <HelpCircle className="w-4 h-4 text-dc-blue-strong shrink-0 mt-0.5" />
        <div className="text-xs text-dc-text leading-relaxed">
          Butuh penyesuaian izin akses admin atau sinkronisasi wilayah baru? Hubungi akun Founder utama di{' '}
          <span className="font-semibold text-[#2c6da0]">{FOUNDER_GMAIL}</span>.
        </div>
      </div>
    </div>
  );
};
