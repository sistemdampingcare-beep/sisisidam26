import React from 'react';
import {
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  Users,
  Contact,
  BriefcaseMedical,
  CalendarCheck,
  Activity,
  Wallet,
  Megaphone,
  FolderKanban,
  FileText,
  BarChart3,
  StickyNote,
  HelpCircle,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { AppPageId } from '../../types/database';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface NavItem {
  id: AppPageId;
  label: string;
  icon: React.FC<{ className?: string }>;
}

export const MAIN_MENU: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'regions', label: 'Manajemen Wilayah', icon: MapPin },
  { id: 'admins', label: 'Manajemen Admin', icon: ShieldCheck },
  { id: 'team', label: 'Manajemen Tim', icon: Users },
  { id: 'clients', label: 'Data Klien', icon: Contact },
  { id: 'services', label: 'Manajemen Layanan', icon: BriefcaseMedical },
  { id: 'bookings', label: 'Booking & Penjadwalan', icon: CalendarCheck },
  { id: 'operations', label: 'Operasional', icon: Activity },
  { id: 'finance', label: 'Keuangan', icon: Wallet },
  { id: 'marketing', label: 'Media Sosial & Marketing', icon: Megaphone },
  { id: 'projects', label: 'Proyek & Kerja Sama', icon: FolderKanban },
  { id: 'documents', label: 'Dokumen & SOP', icon: FileText },
  { id: 'analytics', label: 'Analitik & Laporan', icon: BarChart3 },
];

export const OTHER_MENU: NavItem[] = [
  { id: 'notes', label: 'Catatan', icon: StickyNote },
  { id: 'help', label: 'Pusat Bantuan', icon: HelpCircle },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

interface SidebarProps {
  activePage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const renderNavGroup = (title: string, items: NavItem[]) => (
    <div className="mb-5">
      {!collapsed && (
        <div className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-dc-text-muted">
          {title}
        </div>
      )}
      <nav className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-dc-pink-light text-[#a84673]'
                  : 'text-dc-text-muted hover:bg-dc-surface hover:text-dc-text'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-dc-pink-strong' : 'text-dc-text-muted'
                }`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-dc-border">
      {/* Header Logo */}
      <div className="h-14 flex items-center justify-between px-3.5 border-b border-dc-border shrink-0">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <img
            src="/pwa-192x192.png"
            alt="Logo SISDAM Dampingcare"
            className="w-8 h-8 rounded-lg border border-dc-border shrink-0 object-cover bg-white"
          />
          {!collapsed && (
            <div className="leading-tight truncate">
              <div className="text-sm font-bold text-dc-text tracking-tight">Dampingcare System</div>
            </div>
          )}
        </div>

        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 rounded-md text-dc-text-muted hover:bg-dc-surface hover:text-dc-text"
          title={collapsed ? 'Perluas sidebar' : 'Perkecil sidebar'}
          aria-label={collapsed ? 'Perluas sidebar' : 'Perkecil sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>

        <button
          onClick={onCloseMobile}
          className="lg:hidden p-2 rounded-md text-dc-text-muted hover:bg-dc-surface min-h-[40px] min-w-[40px] flex items-center justify-center"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Menu Scrollable */}
      <div className="flex-1 overflow-y-auto p-2.5">
        {renderNavGroup('Menu Utama', MAIN_MENU)}
        {renderNavGroup('Menu Lainnya', OTHER_MENU)}
      </div>

      {/* PWA Install Slot (hanya tampil jika belum terinstal & sidebar terbuka) */}
      {!collapsed && (
        <div className="p-3 border-t border-dc-border">
          <PWAInstallButton compact />
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-dc-text/40" onClick={onCloseMobile} />
          <div className="relative w-68 max-w-[82vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
