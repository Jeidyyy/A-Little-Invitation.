import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  sanitizeString,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  signingIn: boolean;
  authError: string | null;
  signIn: () => Promise<User | null>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  return null;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubAdmin: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubAdmin) {
        unsubAdmin();
        unsubAdmin = null;
      }

      setUser(firebaseUser);
      setHasAdminDoc(false);

      if (!firebaseUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const isBootstrappedAdmin =
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

      const userPath = `users/${firebaseUser.uid}`;
      const userRef = doc(db, 'users', firebaseUser.uid);

      try {
        const existingSnap = await getDoc(userRef);
        const safeName = sanitizeString(
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Sweetheart',
          80
        );
        const safeEmail = sanitizeString(firebaseUser.email || '', 160);
        const safePhoto = firebaseUser.photoURL
          ? sanitizeString(firebaseUser.photoURL, 500)
          : undefined;

        if (!existingSnap.exists()) {
          const newProfilePayload: Record<string, unknown> = {
            uid: firebaseUser.uid,
            displayName: safeName || 'Member',
            email: safeEmail,
            role: isBootstrappedAdmin ? 'admin' : 'user',
            createdAt: serverTimestamp(),
            lastLoginAt: serverTimestamp(),
          };
          if (safePhoto) {
            newProfilePayload.photoURL = safePhoto;
          }
          await setDoc(userRef, newProfilePayload);
        } else {
          const existingData = existingSnap.data();
          const updatePayload: Record<string, unknown> = {
            displayName: safeName || existingData.displayName || 'Member',
            email: safeEmail,
            lastLoginAt: serverTimestamp(),
          };
          if (safePhoto) {
            updatePayload.photoURL = safePhoto;
          }
          if (isBootstrappedAdmin && existingData.role !== 'admin') {
            updatePayload.role = 'admin';
          }
          await updateDoc(userRef, updatePayload);
        }
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          userPath
        );
      }

      unsubProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setProfile({
              uid: String(d.uid),
              displayName: String(d.displayName || ''),
              email: String(d.email || ''),
              photoURL: typeof d.photoURL === 'string' ? d.photoURL : undefined,
              role: d.role === 'admin' ? 'admin' : 'user',
              createdAt: toDate(d.createdAt),
              lastLoginAt: toDate(d.lastLoginAt),
            });
          } else {
            setProfile(null);
          }
          setAuthReady(true);
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, userPath);
        }
      );

      const adminRef = doc(db, 'admins', firebaseUser.uid);
      unsubAdmin = onSnapshot(
        adminRef,
        (snap) => {
          setHasAdminDoc(snap.exists());
        },
        (err) => {
          handleFirestoreError(err, OperationType.GET, `admins/${firebaseUser.uid}`);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubAdmin) unsubAdmin();
    };
  }, []);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() ||
        hasAdminDoc ||
        profile?.role === 'admin')
  );

  const signIn = async (): Promise<User | null> => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const loggedIn = await signInWithGoogle();
      return loggedIn;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in was interrupted or blocked. Please allow popups and try again.');
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  };

  const logout = async () => {
    setAuthError(null);
    await signOutUser();
  };

  const clearAuthError = () => setAuthError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        signingIn,
        authError,
        signIn,
        logout,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
