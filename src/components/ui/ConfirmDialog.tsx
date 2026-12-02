import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
}> = ({ open, onClose, onConfirm, title, message, confirmLabel = 'Ya, Hapus', loading }) => (
  <Modal open={open} onClose={onClose} title={title} maxWidth="sm">
    <div className="flex items-start gap-3">
      <div className="p-2 rounded-lg bg-[#fbecee] text-dc-danger shrink-0">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <p className="text-sm text-dc-text-muted leading-relaxed">{message}</p>
    </div>
    <div className="flex justify-end gap-2 mt-6">
      <Button variant="outline" onClick={onClose}>
        Batal
      </Button>
      <Button variant="danger" onClick={onConfirm} loading={loading}>
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);
