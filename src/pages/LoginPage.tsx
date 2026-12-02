import React, { useState } from 'react';
import { ShieldCheck, AlertCircle, Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { AUTHORIZED_FOUNDER_EMAILS } from '../lib/firebase';
import { Button } from '../components/ui/Button';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';

export const LoginPage: React.FC = () => {
  const { signInWithGmail, authError } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    await signInWithGmail();
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-dc-surface flex flex-col items-center justify-center p-4">
      <div className="bg-white w-full max-w-md border border-dc-border rounded-2xl p-7 space-y-6">
        <div className="flex items-center gap-3.5">
          <img
            src="/pwa-192x192.png"
            alt="Logo SISDAM Dampingcare"
            className="w-12 h-12 rounded-xl border border-dc-border object-cover shrink-0 bg-white"
          />
          <div>
            <h1 className="text-lg font-bold text-dc-text">Dampingcare System</h1>
            <p className="text-xs text-dc-text-muted">
              Integrated Business &amp; Operational Management · SISDAM
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-dc-blue-light/60 border border-[#c4e1f9] flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-dc-blue-strong shrink-0 mt-0.5" />
          <p className="text-xs text-dc-text leading-relaxed">
            Masuk menggunakan akun Gmail terdaftar{' '}
            <span className="font-semibold text-[#2c6da0]">
              {AUTHORIZED_FOUNDER_EMAILS.join(' / ')}
            </span>{' '}
            atau akun Gmail Admin yang telah aktif di sistem.
          </p>
        </div>

        {authError && (
          <div className="p-3 rounded-lg bg-[#fbecee] border border-[#f3c5c9] flex items-start gap-2 text-xs text-dc-danger">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{authError}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <Button onClick={handleGoogleLogin} loading={submitting} className="w-full py-2.5">
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            Masuk dengan Akun Google (Gmail)
          </Button>

          <div className="flex justify-center pt-1">
            <PWAInstallButton />
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-dc-text-muted pt-3 border-t border-dc-border">
          <Lock className="w-3 h-3 shrink-0" />
          <span>Dilindungi Firebase Auth &amp; Firestore Security Rules</span>
        </div>
      </div>
    </div>
  );
};
