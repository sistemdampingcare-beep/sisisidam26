import React from 'react';
import { CheckCircle2, Clock, AlertCircle, XCircle, Circle } from 'lucide-react';

export type StatusTone = 'pink' | 'blue' | 'success' | 'warning' | 'danger' | 'neutral';

export const StatusLabel: React.FC<{ label: string; tone?: StatusTone }> = ({
  label,
  tone = 'neutral',
}) => {
  const styles: Record<StatusTone, string> = {
    pink: 'text-[#a84673]',
    blue: 'text-[#2c6da0]',
    success: 'text-dc-success',
    warning: 'text-[#b4781c]',
    danger: 'text-dc-danger',
    neutral: 'text-dc-text-muted',
  };

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
      ? Clock
      : tone === 'danger'
      ? XCircle
      : tone === 'pink' || tone === 'blue'
      ? AlertCircle
      : Circle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${styles[tone]}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};

export function getBookingStatusTone(status: string): StatusTone {
  switch (status) {
    case 'Selesai':
      return 'success';
    case 'Sedang Berlangsung':
      return 'pink';
    case 'Terjadwal':
      return 'blue';
    case 'Dibatalkan':
      return 'danger';
    case 'Menunggu Pembayaran':
    case 'Menunggu Pelaksana':
    case 'Menunggu Konfirmasi':
      return 'warning';
    default:
      return 'neutral';
  }
}
