import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  enableNetwork,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCNGxkiPgr39wjNvS2BseqOEvlYa3wkyF0',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'aim-z6-supply.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'aim-z6-supply',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'aim-z6-supply.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '306286869073',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:306286869073:web:df04f269c07236ec87d670',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-E9KDHKH6EH',
};

const databaseId = (import.meta.env.VITE_FIREBASE_DATABASE_ID || '(default)').trim();

export const app = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(firebaseConfig);
export const auth = getAuth(app);

function createFirestoreInstance(): Firestore {
  const customDb = databaseId && databaseId !== '(default)' ? databaseId : undefined;
  const settings = {
    experimentalForceLongPolling: true,
    ignoreUndefinedProperties: true,
  };
  try {
    return customDb
      ? initializeFirestore(app, settings, customDb)
      : initializeFirestore(app, settings);
  } catch {
    return customDb ? getFirestore(app, customDb) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();

export async function ensureFirestoreOnline(): Promise<void> {
  try {
    await enableNetwork(db);
  } catch {
    // Ignore if already online
  }
}

let connectionChecked = false;

export async function testFirestoreConnection(): Promise<{ ok: boolean; offline?: boolean }> {
  if (connectionChecked) return { ok: true };
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration for project aim-z6-supply.');
      return { ok: false, offline: true };
    }
    return { ok: true };
  }
}

/**
 * Provisions a new Firebase Auth Email/Password account for a Class Member
 * using a temporary secondary Firebase App instance so the logged-in Admin's
 * Google session is NEVER interrupted or signed out. Works 100% on the free
 * Firebase Spark tier with zero Cloud Functions or Admin SDK.
 */
export async function createEmailPasswordAuthAccount(
  email: string,
  temporaryPassword: string,
  sendReset = false,
): Promise<{ uid: string }> {
  const secondaryName = `member-creator-${Date.now()}`;
  const secondaryApp: FirebaseApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      email.trim(),
      temporaryPassword,
    );
    const uid = credential.user.uid;
    if (sendReset) {
      await sendPasswordResetEmail(secondaryAuth, email.trim()).catch(() => {
        // Non-fatal if reset email fails immediately after creation
      });
    }
    await signOut(secondaryAuth);
    return { uid };
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export async function createMemberAuthAccount(
  email: string,
  temporaryPassword: string,
  sendReset = false,
): Promise<{ uid: string }> {
  return createEmailPasswordAuthAccount(email, temporaryPassword, sendReset);
}
