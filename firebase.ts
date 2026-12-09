import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// These values are injected at build time from environment variables
// (see vite.config.ts). They are safe to expose in client-side code —
// Firebase web config is not a secret; access is controlled by
// Firestore Security Rules (see firestore.rules), not by hiding this config.
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Which Firestore database to use. Normally the project's "(default)" database
// (live data). For SAFE testing, a preview build can set FIRESTORE_DB to a
// restored test copy (e.g. "fisrt") so Phase 2 can be proven against test data
// without ever touching live. Empty / unset => the default (live) database.
const firestoreDb = (process.env.FIRESTORE_DB || '').trim();
export const firestoreDbName = firestoreDb || '(default)';
export const db = firestoreDb ? getFirestore(app, firestoreDb) : getFirestore(app);
