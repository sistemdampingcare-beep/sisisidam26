import React from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { AppPageId, NotificationRecord } from '../../types/database';
import { formatDateTime } from '../../lib/formatters';
import { updateDocument } from '../../services/firestoreCrud';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: NotificationRecord[];
  onRefresh: () => void;
  onNavigate: (page: AppPageId) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  open,
  onClose,
  notifications,
  onRefresh,
  onNavigate,
}) => {
  if (!open) return null;

  const markRead = async (n: NotificationRecord) => {
    if (!n.is_read) {
      await updateDocument('notifications', n.id, { is_read: true });
      onRefresh();
    }
    if (n.related_entity === 'bookings') onNavigate('bookings');
    else if (n.related_entity === 'transactions') onNavigate('finance');
    onClose();
  };

  const markAllRead = async () => {
    await Promise.all(
      notifications
        .filter((n) => !n.is_read)
        .map((n) => updateDocument('notifications', n.id, { is_read: true }))
    );
    onRefresh();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-dc-text/40" onClick={onClose}>
      <div
        className="w-full max-w-md bg-white h-full border-l border-dc-border flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-dc-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-dc-pink-strong" />
            <h3 className="text-sm font-semibold text-dc-text">Pusat Notifikasi</h3>
          </div>
          <div className="flex items-center gap-2">
            {notifications.some((n) => !n.is_read) && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-dc-blue-strong hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Tandai dibaca
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg text-dc-text-muted hover:bg-dc-surface">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-dc-border">
          {!notifications.length ? (
            <div className="p-8 text-center text-xs text-dc-text-muted">
              Belum ada notifikasi aktivitas sistem.
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => markRead(n)}
                className={`w-full text-left px-5 py-3.5 hover:bg-dc-surface transition-colors ${
                  !n.is_read ? 'bg-dc-pink-light/30' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-dc-text">{n.title}</span>
                  <span className="text-[11px] text-dc-text-muted">{formatDateTime(n.created_at)}</span>
                </div>
                <p className="text-xs text-dc-text-muted mt-1 leading-relaxed">{n.message}</p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
