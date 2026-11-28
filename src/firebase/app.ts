// Firebase setup for Daybook.
//
// Everything here degrades gracefully: if no Firebase project is
// configured (no VITE_FIREBASE_* variables in .env), the app still runs
// as a local journal and says so in the UI, instead of crashing. The AI
// features and cloud sync are the only parts that need the project — see
// SETUP_FIREBASE.md for the five-minute checklist.

import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from 'firebase/app-check';
import { getAuth, onAuthStateChanged, signInAnonymously, type Auth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import {
  fetchAndActivate,
  getRemoteConfig,
  getValue,
  type RemoteConfig,
} from 'firebase/remote-config';
import { setCloudModelName } from '../ai/engine';
import type { JournalEntry } from '../store/entries';

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

function readConfig(): FirebaseConfig | null {
  const env = import.meta.env;
  const config: FirebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY ?? '',
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: env.VITE_FIREBASE_PROJECT_ID ?? '',
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: env.VITE_FIREBASE_APP_ID ?? '',
  };
  const missing = Object.entries(config)
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length > 0) {
    console.info(
      '[Daybook] Firebase is not configured. Missing:',
      missing.join(', '),
      '— running as a local journal. See SETUP_FIREBASE.md.',
    );
    return null;
  }
  return config;
}

const config = readConfig();

export function isFirebaseConfigured(): boolean {
  return config !== null;
}

export function getFirebaseProjectId(): string | null {
  return config?.projectId ?? null;
}

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let remoteConfig: RemoteConfig | null = null;
let appCheck: AppCheck | null = null;

/** The Firebase app instance. Throws when no project is configured. */
export function getFirebaseApp(): FirebaseApp {
  if (!config) throw new Error('Firebase is not configured.');
  if (!app) app = initializeApp(config);
  return app;
}

/**
 * Initialise the Firebase services Daybook uses. Safe to call when no
 * project is configured — it simply does nothing and returns false.
 *
 * - App Check: enforced when a reCAPTCHA Enterprise site key is set
 *   (VITE_RECAPTCHA_ENTERPRISE_SITE_KEY). In local development the App
 *   Check debug token is enabled, which the contest rules accept.
 * - Remote Config: drives the cloud model name, the default privacy mode
 *   and the digest feature flag, so behaviour can change without a deploy.
 * - Auth: anonymous sign-in, so entries belong to a per-device account
 *   without asking the user for anything.
 * - Firestore: offline persistence on, so entries written offline sync
 *   when the connection returns.
 */
export async function initFirebase(): Promise<boolean> {
  if (!config) return false;
  const firebaseApp = getFirebaseApp();

  if (import.meta.env.DEV) {
    // App Check debug token for localhost. Accepted in submissions.
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      true;
  }
  const siteKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY as string | undefined;
  if (siteKey) {
    try {
      appCheck = initializeAppCheck(firebaseApp, {
        provider: new ReCaptchaEnterpriseProvider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    } catch (err) {
      console.warn('[Daybook] App Check could not start:', err);
    }
  } else {
    console.info(
      '[Daybook] No reCAPTCHA Enterprise site key set — App Check is off. Add VITE_RECAPTCHA_ENTERPRISE_SITE_KEY to enable it.',
    );
  }
  void appCheck;

  try {
    db = initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({}),
    });
  } catch {
    db = getFirestore(firebaseApp);
  }

  auth = getAuth(firebaseApp);
  try {
    if (!auth.currentUser) await signInAnonymously(auth);
  } catch (err) {
    console.warn('[Daybook] Anonymous sign-in failed (entries stay local):', err);
  }

  try {
    remoteConfig = getRemoteConfig(firebaseApp);
    remoteConfig.settings.minimumFetchIntervalMillis = 3_600_000;
    remoteConfig.defaultConfig = {
      cloud_model: 'gemini-2.5-flash',
      default_privacy: 'balanced',
      digest_enabled: true,
    };
    await fetchAndActivate(remoteConfig);
    setCloudModelName(getValue(remoteConfig, 'cloud_model').asString());
  } catch (err) {
    console.warn('[Daybook] Remote Config fetch failed, using defaults:', err);
  }

  return true;
}

/** The Remote Config default privacy mode, or 'balanced' when unset. */
export function getRemoteDefaultPrivacy(): 'private' | 'balanced' | 'cloud' {
  if (!remoteConfig) return 'balanced';
  const value = getValue(remoteConfig, 'default_privacy').asString();
  return value === 'private' || value === 'cloud' ? value : 'balanced';
}

/** Whether the weekly digest is enabled by Remote Config. */
export function isDigestEnabled(): boolean {
  if (!remoteConfig) return true;
  return getValue(remoteConfig, 'digest_enabled').asBoolean();
}

/** Current anonymous user id, or null when signed out / unconfigured. */
export function getUserId(): string | null {
  return auth?.currentUser?.uid ?? null;
}

/** Keep the UI informed about sign-in state. */
export function onAuth(cb: (uid: string | null) => void): () => void {
  if (!auth) {
    cb(null);
    return () => undefined;
  }
  return onAuthStateChanged(auth, (user) => cb(user?.uid ?? null));
}

function entriesCollection(uid: string) {
  if (!db) throw new Error('Firestore is not initialised.');
  return collection(db, 'users', uid, 'entries');
}

/** Mirror one entry to Firestore (best effort — local copy is the source of truth). */
export async function syncEntryToFirestore(uid: string, entry: JournalEntry): Promise<void> {
  const { id, ...rest } = entry;
  await setDoc(doc(entriesCollection(uid), id), { ...rest, updatedAt: new Date().toISOString() });
}

/** Remove one entry from Firestore (best effort). */
export async function deleteEntryFromFirestore(uid: string, entryId: string): Promise<void> {
  await deleteDoc(doc(entriesCollection(uid), entryId));
}

/**
 * Listen for remote entry changes (e.g. the same account on another
 * device). Calls back with the full remote list whenever it changes.
 */
export function subscribeToRemoteEntries(
  uid: string,
  cb: (entries: JournalEntry[]) => void,
): () => void {
  if (!db) return () => undefined;
  return onSnapshot(
    entriesCollection(uid),
    (snapshot) => {
      cb(
        snapshot.docs.map((d) => {
          const data = d.data() as Omit<JournalEntry, 'id'>;
          return { ...data, id: d.id };
        }),
      );
    },
    (err) => console.warn('[Daybook] Firestore listener failed:', err),
  );
}
