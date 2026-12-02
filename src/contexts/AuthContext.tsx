import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, AUTHORIZED_FOUNDER_EMAILS, db, googleProvider } from '../lib/firebase';
import { ensureInitialRegions } from '../services/firestoreCrud';

export interface AppUser {
  uid: string;
  email: string;
  full_name: string;
  role: 'founder' | 'admin';
  photo_url?: string;
  is_active: boolean;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  authError: string;
  calendarAccessToken: string | null;
  signInWithGmail: () => Promise<void>;
  connectGoogleCalendar: () => Promise<string | null>;
  clearCalendarToken: () => void;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

// Disimpan khusus di memori runtime (tidak di localStorage/sessionStorage)
let cachedCalendarToken: string | null = null;

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [calendarAccessToken, setCalendarAccessToken] = useState<string | null>(cachedCalendarToken);

  const verifyAndLoadUser = async (fbUser: FirebaseUser) => {
    const email = (fbUser.email || '').toLowerCase();
    const userRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);

    if (AUTHORIZED_FOUNDER_EMAILS.includes(email)) {
      const profileData: AppUser = {
        uid: fbUser.uid,
        email,
        full_name: snap.exists() ? snap.data().full_name : fbUser.displayName || 'Founder Dampingcare',
        role: 'founder',
        photo_url: fbUser.photoURL || '',
        is_active: true,
      };

      if (!snap.exists()) {
        await setDoc(userRef, {
          ...profileData,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      }
      await ensureInitialRegions();
      setUser(profileData);
      setAuthError('');
      return;
    }

    if (snap.exists() && snap.data().is_active === true) {
      await ensureInitialRegions();
      setUser(snap.data() as AppUser);
      setAuthError('');
      return;
    }

    const adminQuery = query(
      collection(db, 'admins'),
      where('email', '==', email),
      where('is_active', '==', true)
    );
    const adminSnap = await getDocs(adminQuery);

    if (!adminSnap.empty) {
      const adminDoc = adminSnap.docs[0].data();
      const newAdminUser: AppUser = {
        uid: fbUser.uid,
        email,
        full_name: adminDoc.full_name || fbUser.displayName || 'Admin Dampingcare',
        role: adminDoc.access_level === 'founder' ? 'founder' : 'admin',
        photo_url: fbUser.photoURL || '',
        is_active: true,
      };
      await setDoc(userRef, {
        ...newAdminUser,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
      await ensureInitialRegions();
      setUser(newAdminUser);
      setAuthError('');
      return;
    }

    cachedCalendarToken = null;
    setCalendarAccessToken(null);
    await firebaseSignOut(auth);
    setUser(null);
    setAuthError(
      `Akses ditolak untuk ${email}. Silakan masuk dengan akun resmi (${AUTHORIZED_FOUNDER_EMAILS.join(', ')}) atau pastikan email Anda terdaftar aktif di Manajemen Admin.`
    );
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          await verifyAndLoadUser(fbUser);
        } catch (err: any) {
          setAuthError(err?.message || 'Gagal memverifikasi akun Firebase.');
          setUser(null);
        }
      } else {
        cachedCalendarToken = null;
        setCalendarAccessToken(null);
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGmail = async () => {
    setAuthError('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedCalendarToken = credential.accessToken;
        setCalendarAccessToken(credential.accessToken);
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setAuthError(err?.message || 'Gagal masuk dengan akun Google.');
      }
    }
  };

  const connectGoogleCalendar = async (): Promise<string | null> => {
    try {
      const result = auth.currentUser
        ? await reauthenticateWithPopup(auth.currentUser, googleProvider)
        : await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedCalendarToken = credential.accessToken;
        setCalendarAccessToken(credential.accessToken);
        return credential.accessToken;
      }
      return null;
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        return null;
      }
      throw err;
    }
  };

  const clearCalendarToken = () => {
    cachedCalendarToken = null;
    setCalendarAccessToken(null);
  };

  const signOut = async () => {
    cachedCalendarToken = null;
    setCalendarAccessToken(null);
    await firebaseSignOut(auth);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        calendarAccessToken,
        signInWithGmail,
        connectGoogleCalendar,
        clearCalendarToken,
        signOut,
        clearAuthError: () => setAuthError(''),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
