import React, { useState } from 'react';
import { Menu, Search, Bell, Plus, LogOut, Settings, ChevronRight } from 'lucide-react';
import { AppPageId } from '../../types/database';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface HeaderProps {
  pageTitle: string;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onQuickAdd: (page: AppPageId) => void;
  onNavigate: (page: AppPageId) => void;
  unreadCount: number;
  userEmail?: string;
  userName?: string;
  userRole?: string;
  photoUrl?: string;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  pageTitle,
  onOpenMobileMenu,
  onOpenSearch,
  onOpenNotifications,
  onQuickAdd,
  onNavigate,
  unreadCount,
  userEmail,
  userName,
  userRole,
  photoUrl,
  onSignOut,
}) => {
  const [quickOpen, setQuickOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-dc-border px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-3">
      {/* Kiri: Mobile Drawer Trigger + Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-lg text-dc-text-muted hover:bg-dc-surface min-h-[40px] min-w-[40px] flex items-center justify-center"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-1.5 text-sm min-w-0">
          <span className="hidden sm:inline text-dc-text-muted whitespace-nowrap">Dampingcare</span>
          <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-dc-text-muted shrink-0" />
          <span className="font-semibold text-dc-text truncate">{pageTitle}</span>
        </div>
      </div>

      {/* Kanan: Global Search, PWA Install, Tambah Cepat, Notifikasi, Profil */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          onClick={onOpenSearch}
          className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-lg border border-dc-border bg-dc-surface hover:bg-white text-xs text-dc-text-muted transition-colors whitespace-nowrap"
          title="Pencarian Global (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Cari cepat...</span>
          <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] bg-white border border-dc-border rounded font-mono">
            Ctrl+K
          </kbd>
        </button>

        <div className="hidden sm:block">
          <PWAInstallButton compact />
        </div>

        {/* Tambah Cepat */}
        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen(false);
              setQuickOpen((v) => !v);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-dc-pink-strong hover:bg-[#dc7aa7] text-white text-xs font-medium whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Tambah Cepat</span>
          </button>

          {quickOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setQuickOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-48 bg-white border border-dc-border rounded-xl shadow-lg py-1.5 z-40">
                {[
                  { label: 'Booking Baru', page: 'bookings' as AppPageId },
                  { label: 'Klien Baru', page: 'clients' as AppPageId },
                  { label: 'Transaksi Keuangan', page: 'finance' as AppPageId },
                  { label: 'Catatan Baru', page: 'notes' as AppPageId },
                  { label: 'Upload Dokumen / SOP', page: 'documents' as AppPageId },
                ].map((q) => (
                  <button
                    key={q.page}
                    onClick={() => {
                      setQuickOpen(false);
                      onQuickAdd(q.page);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-dc-text hover:bg-dc-pink-light/60"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Notifikasi */}
        <button
          onClick={onOpenNotifications}
          className="relative p-2 rounded-lg text-dc-text-muted hover:bg-dc-surface min-h-[36px] min-w-[36px] flex items-center justify-center"
          title="Pusat Notifikasi"
          aria-label="Pusat Notifikasi"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-dc-pink-strong text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* Profil Pengguna */}
        <div className="relative">
          <button
            onClick={() => {
              setQuickOpen(false);
              setProfileOpen((v) => !v);
            }}
            className="flex items-center gap-2 pl-1.5 pr-1 py-1 rounded-lg hover:bg-dc-surface min-h-[36px]"
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={userName || 'Profil'}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-dc-border"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-dc-blue-light text-dc-blue-strong flex items-center justify-center text-xs font-bold">
                {(userName || 'D').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="hidden md:block text-left leading-tight">
              <div className="text-xs font-medium text-dc-text max-w-[120px] truncate">{userName || 'Pengguna'}</div>
              <div className="text-[10px] text-dc-text-muted capitalize">{userRole || 'admin'}</div>
            </div>
          </button>

          {profileOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setProfileOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-56 bg-white border border-dc-border rounded-xl shadow-lg py-1.5 z-40">
                <div className="px-3.5 py-2 border-b border-dc-border">
                  <div className="text-xs font-semibold text-dc-text truncate">{userName}</div>
                  <div className="text-[11px] text-dc-text-muted truncate">{userEmail}</div>
                </div>
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('settings');
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-dc-text hover:bg-dc-surface"
                >
                  <Settings className="w-3.5 h-3.5" /> Pengaturan Akun
                </button>
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    onSignOut();
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2 text-xs text-dc-danger hover:bg-[#fbecee]"
                >
                  <LogOut className="w-3.5 h-3.5" /> Keluar Sistem
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
