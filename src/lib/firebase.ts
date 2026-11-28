import { initializeApp } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import type { FirebaseStorage } from 'firebase/storage';

/**
 * Firebase configuration — read ONLY from environment variables.
 * Never hardcode a key here. See `.env.example` and README.md for setup.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env
    .VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

/** True only when the minimum config (apiKey + projectId) is present. */
export const isFirebaseConfigured: boolean = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId,
);

/**
 * Lazily initialised: the app is only created when Firebase is configured.
 * When unconfigured, auth / db / storage are all `null` and the app shows
 * a setup-pending state instead of crashing.
 */
let app: FirebaseApp | null = null;
if (isFirebaseConfigured) {
  app = initializeApp({
    apiKey: firebaseConfig.apiKey as string,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId as string,
    storageBucket: firebaseConfig.storageBucket,
    messagingSenderId: firebaseConfig.messagingSenderId,
    appId: firebaseConfig.appId,
  });
}

export const firebaseApp: FirebaseApp | null = app;
/**
 * Typed as non-null so call sites can use `collection(db, …)` directly.
 * At runtime these are `null` when Firebase is unconfigured — every
 * Firestore call site is reached only after an `isFirebaseConfigured`
 * check (public pages) or behind `ProtectedRoute`, which renders a
 * setup-pending card instead. Never call Firestore unconditionally.
 */
export const auth: Auth = app ? getAuth(app) : (null as unknown as Auth);
export const db: Firestore = app ? getFirestore(app) : (null as unknown as Firestore);
export const storage: FirebaseStorage = app
  ? getStorage(app)
  : (null as unknown as FirebaseStorage);
