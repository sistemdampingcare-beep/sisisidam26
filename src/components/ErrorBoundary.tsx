import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi kesalahan sistem yang tidak terduga.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `${parsed.error} (Operasi: ${parsed.operationType}, Path: ${parsed.path || '-'})`;
        }
      } catch {
        // non-JSON error
      }

      return (
        <div className="min-h-screen bg-dc-surface flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-dc-border rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#fbecee] text-dc-danger flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-dc-text">Gangguan Sistem Terdeteksi</h2>
                <p className="text-xs text-dc-text-muted">Dampingcare System (SISDAM)</p>
              </div>
            </div>
            <p className="text-xs text-dc-text-muted leading-relaxed break-words bg-dc-surface p-3 rounded-lg border border-dc-border">
              {friendly}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-dc-pink-strong text-white text-sm font-medium hover:bg-[#dc7aa7] transition-colors"
            >
              <RotateCcw className="w-4 h-4" /> Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
