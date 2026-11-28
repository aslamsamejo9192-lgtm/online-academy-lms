import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { Timestamp } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase';

export type Role = 'student' | 'instructor' | 'admin';

/** The `users/{uid}` document. `role` is a plain Firestore field. */
export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: Role;
  phone?: string;
  photoURL?: string;
  createdAt?: Timestamp | null;
}

export interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  /** Same as `profile?.role`, or null when signed out / no profile yet. */
  role: Role | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const NOT_CONFIGURED = 'Firebase is not configured yet.';

function requireFirebase(): { auth: NonNullable<typeof auth>; db: NonNullable<typeof db> } {
  if (!auth || !db) throw new Error(NOT_CONFIGURED);
  return { auth, db };
}

async function fetchProfile(uid: string): Promise<UserProfile | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  // When Firebase is unconfigured there is nothing to wait for.
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      void (async () => {
        setUser(firebaseUser);
        if (firebaseUser) {
          setProfile(await fetchProfile(firebaseUser.uid));
        } else {
          setProfile(null);
        }
        setLoading(false);
      })();
    });
    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string): Promise<void> => {
    const { auth: fbAuth } = requireFirebase();
    const cred = await signInWithEmailAndPassword(fbAuth, email, password);
    setUser(cred.user);
    setProfile(await fetchProfile(cred.user.uid));
  };

  const signUp = async (
    name: string,
    email: string,
    password: string,
  ): Promise<void> => {
    const { auth: fbAuth, db: fbDb } = requireFirebase();
    const cred = await createUserWithEmailAndPassword(fbAuth, email, password);
    await updateProfile(cred.user, { displayName: name });

    // Build the doc without `undefined` values — Firestore rejects them.
    const data: Record<string, unknown> = {
      uid: cred.user.uid,
      name,
      email,
      role: 'student',
      createdAt: serverTimestamp(),
    };
    if (cred.user.photoURL) data.photoURL = cred.user.photoURL;
    await setDoc(doc(fbDb, 'users', cred.user.uid), data);

    setUser(cred.user);
    setProfile({
      uid: cred.user.uid,
      name,
      email,
      role: 'student',
      photoURL: cred.user.photoURL ?? undefined,
      createdAt: null,
    });
  };

  const signInWithGoogle = async (): Promise<void> => {
    const { auth: fbAuth, db: fbDb } = requireFirebase();
    const cred = await signInWithPopup(fbAuth, new GoogleAuthProvider());
    const ref = doc(fbDb, 'users', cred.user.uid);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      const name = cred.user.displayName ?? 'Student';
      const email = cred.user.email ?? '';
      const data: Record<string, unknown> = {
        uid: cred.user.uid,
        name,
        email,
        role: 'student',
        createdAt: serverTimestamp(),
      };
      if (cred.user.photoURL) data.photoURL = cred.user.photoURL;
      await setDoc(ref, data);
      setProfile({
        uid: cred.user.uid,
        name,
        email,
        role: 'student',
        photoURL: cred.user.photoURL ?? undefined,
        createdAt: null,
      });
    } else {
      setProfile(snap.data() as UserProfile);
    }
    setUser(cred.user);
  };

  const signOut = async (): Promise<void> => {
    const { auth: fbAuth } = requireFirebase();
    await firebaseSignOut(fbAuth);
    setUser(null);
    setProfile(null);
  };

  const resetPassword = async (email: string): Promise<void> => {
    const { auth: fbAuth } = requireFirebase();
    await sendPasswordResetEmail(fbAuth, email);
  };

  const value: AuthContextValue = {
    user,
    profile,
    role: profile?.role ?? null,
    loading,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    resetPassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
