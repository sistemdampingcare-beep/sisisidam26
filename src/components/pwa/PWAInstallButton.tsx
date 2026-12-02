import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <Button
        variant="secondary"
        size="sm"
        icon={<Download className="w-3.5 h-3.5" />}
        onClick={install}
        title="Instal SISDAM di perangkat"
      >
        {compact ? 'Instal SISDAM' : 'Instal Aplikasi SISDAM'}
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button
          variant="outline"
          size="sm"
          icon={<Smartphone className="w-3.5 h-3.5 text-dc-blue-strong" />}
          onClick={() => setShowIOSGuide(true)}
        >
          {compact ? 'Instal iOS' : 'Instal SISDAM (iOS)'}
        </Button>

        <Modal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Instal SISDAM di iPhone / iPad"
          subtitle="Ikuti 2 langkah berikut di browser Safari"
          maxWidth="sm"
        >
          <div className="space-y-4 text-sm text-dc-text">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-dc-surface border border-dc-border">
              <div className="w-8 h-8 rounded-lg bg-dc-blue-light text-dc-blue-strong flex items-center justify-center shrink-0">
                <Share className="w-4 h-4" />
              </div>
              <div>
                <div className="font-semibold text-xs">1. Ketuk tombol Bagikan (Share)</div>
                <p className="text-xs text-dc-text-muted mt-0.5">
                  Ketuk ikon kotak dengan panah ke atas pada bilah bawah atau atas Safari.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-dc-surface border border-dc-border">
              <div className="w-8 h-8 rounded-lg bg-dc-pink-light text-[#a84673] flex items-center justify-center shrink-0">
                <PlusSquare className="w-4 h-4" />
              </div>
              <div>
                <div className="font-semibold text-xs">2. Pilih Tambah ke Layar Utama</div>
                <p className="text-xs text-dc-text-muted mt-0.5">
                  Gulir ke bawah, pilih <strong>Tambah ke Layar Utama</strong> (Add to Home Screen), lalu ketuk <strong>Tambah</strong>. Aplikasi <strong>SISDAM</strong> siap digunakan seperti aplikasi native.
                </p>
              </div>
            </div>

            <Button variant="outline" className="w-full" onClick={() => setShowIOSGuide(false)}>
              Mengerti
            </Button>
          </div>
        </Modal>
      </>
    );
  }

  return null;
};
