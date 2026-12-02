import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { Sidebar, MAIN_MENU, OTHER_MENU } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';
import { NotificationDrawer } from './components/layout/NotificationDrawer';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { RegionsPage } from './pages/RegionsPage';
import { AdminsPage } from './pages/AdminsPage';
import { TeamPage } from './pages/TeamPage';
import { ClientsPage } from './pages/ClientsPage';
import { ServicesPage } from './pages/ServicesPage';
import { BookingsPage } from './pages/BookingsPage';
import { OperationsPage } from './pages/OperationsPage';
import { FinancePage } from './pages/FinancePage';
import { MarketingPage } from './pages/MarketingPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { NotesPage } from './pages/NotesPage';
import { HelpPage } from './pages/HelpPage';
import { SettingsPage } from './pages/SettingsPage';
import { AppPageId, NotificationRecord } from './types/database';
import { listCollection } from './services/firestoreCrud';

const ALL_PAGES = [...MAIN_MENU, ...OTHER_MENU];

const AppWorkspace: React.FC = () => {
  const { user, loading, signOut } = useAuth();

  const [activePage, setActivePage] = useState<AppPageId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const items = await listCollection<NotificationRecord>('notifications', 'created_at', true);
      setNotifications(items.slice(0, 30));
    } catch {
      // Abaikan jika offline atau belum ada izin sementara
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadNotifications();
    }
  }, [user, loadNotifications]);

  // Shortcut Ctrl+K atau Cmd+K untuk Pencarian Global
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (user) setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user]);

  const pageTitle = useMemo(() => {
    const found = ALL_PAGES.find((item) => item.id === activePage);
    return found ? found.label : 'Dashboard';
  }, [activePage]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-dc-surface flex flex-col items-center justify-center p-4">
        <img
          src="/pwa-192x192.png"
          alt="Logo SISDAM Dampingcare"
          className="w-14 h-14 rounded-xl border border-dc-border mb-3 bg-white object-cover"
        />
        <div className="text-sm font-semibold text-dc-text">Memuat Dampingcare System...</div>
        <div className="text-xs text-dc-text-muted mt-1">SISDAM · Memverifikasi sesi pengguna</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActivePage} />;
      case 'regions':
        return <RegionsPage />;
      case 'admins':
        return <AdminsPage />;
      case 'team':
        return <TeamPage />;
      case 'clients':
        return <ClientsPage />;
      case 'services':
        return <ServicesPage />;
      case 'bookings':
        return <BookingsPage />;
      case 'operations':
        return <OperationsPage />;
      case 'finance':
        return <FinancePage />;
      case 'marketing':
        return <MarketingPage />;
      case 'projects':
        return <ProjectsPage />;
      case 'documents':
        return <DocumentsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'notes':
        return <NotesPage />;
      case 'help':
        return <HelpPage onNavigate={setActivePage} />;
      case 'settings':
        return <SettingsPage onNavigate={setActivePage} />;
      default:
        return <DashboardPage onNavigate={setActivePage} />;
    }
  };

  return (
    <div className="min-h-screen bg-dc-surface text-dc-text flex">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          pageTitle={pageTitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenNotifications={() => {
            loadNotifications();
            setNotificationsOpen(true);
          }}
          onQuickAdd={(page) => setActivePage(page)}
          onNavigate={setActivePage}
          unreadCount={unreadCount}
          userEmail={user.email}
          userName={user.full_name}
          userRole={user.role}
          photoUrl={user.photo_url}
          onSignOut={signOut}
        />

        <main className="flex-1 p-4 sm:p-5 lg:p-6 max-w-[1440px] w-full mx-auto">
          {renderPage()}
        </main>
      </div>

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectResult={(page) => setActivePage(page)}
      />

      <NotificationDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onRefresh={loadNotifications}
        onNavigate={setActivePage}
      />
    </div>
  );
};

export default function App() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      registerSW({ immediate: true });
    }
  }, []);

  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppWorkspace />
          <OfflineIndicator />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
