import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  setPersistence,
  type Auth,
} from 'firebase/auth';

/**
 * Firebase Web SDK configuration for StudioPilot (Spark plan compatible).
 * Reads exclusively from public Vite environment variables:
 *   - VITE_FIREBASE_API_KEY
 *   - VITE_FIREBASE_AUTH_DOMAIN
 *   - VITE_FIREBASE_PROJECT_ID
 *   - VITE_FIREBASE_APP_ID
 *
 * Service account credentials and private keys must NEVER be placed in VITE_* vars.
 */
const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY || '').trim();
const authDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim();
const appId = (import.meta.env.VITE_FIREBASE_APP_ID || '').trim();

const requiredEnv = {
  VITE_FIREBASE_API_KEY: apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: authDomain,
  VITE_FIREBASE_PROJECT_ID: projectId,
  VITE_FIREBASE_APP_ID: appId,
};

export const missingFirebaseEnvVars = Object.entries(requiredEnv)
  .filter(([, value]) => !value)
  .map(([key]) => key);

export const isFirebaseConfigured = missingFirebaseEnvVars.length === 0;

export const firebaseConfigStatus = Object.freeze({
  configured: isFirebaseConfigured,
  projectId: projectId || null,
  authDomain: authDomain || null,
  missingEnvVars: missingFirebaseEnvVars,
  error:
    missingFirebaseEnvVars.length > 0
      ? `Firebase configuration missing: ${missingFirebaseEnvVars.join(', ')}.`
      : null,
});

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let persistenceInitialized = false;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  if (cachedApp) return cachedApp;
  cachedApp =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          apiKey,
          authDomain,
          projectId,
          appId,
        });
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  if (!persistenceInitialized && typeof window !== 'undefined') {
    persistenceInitialized = true;
    void setPersistence(cachedAuth, browserLocalPersistence).catch(() => {
      // Fall back to SDK default persistence if storage is blocked
    });
  }
  return cachedAuth;
}
