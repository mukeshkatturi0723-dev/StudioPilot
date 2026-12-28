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
const rawAuthDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
const authDomain = rawAuthDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim();
const appId = (import.meta.env.VITE_FIREBASE_APP_ID || '').trim();

const PLACEHOLDER_PATTERN =
  /^(your[_-]|replace[_-]|placeholder|firebase\s*auth|example\.com|<.*>)/i;

function isValidHostname(host: string): boolean {
  return /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host) && !/\s/.test(host);
}

const requiredEnv = {
  VITE_FIREBASE_API_KEY: apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: authDomain,
  VITE_FIREBASE_PROJECT_ID: projectId,
  VITE_FIREBASE_APP_ID: appId,
};

export const missingFirebaseEnvVars = Object.entries(requiredEnv)
  .filter(([, value]) => !value || PLACEHOLDER_PATTERN.test(value) || /\s/.test(value))
  .map(([key]) => key);

const invalidReasons: string[] = [];
if (missingFirebaseEnvVars.length > 0) {
  invalidReasons.push(`missing or placeholder: ${missingFirebaseEnvVars.join(', ')}`);
}
if (authDomain && !isValidHostname(authDomain)) {
  invalidReasons.push(
    `VITE_FIREBASE_AUTH_DOMAIN ("${authDomain}") must be a valid hostname like "studiopilot-7a0b9.firebaseapp.com" without spaces or protocol`
  );
}
if (apiKey && !missingFirebaseEnvVars.includes('VITE_FIREBASE_API_KEY') && apiKey.length < 20) {
  invalidReasons.push('VITE_FIREBASE_API_KEY appears malformed');
}

export const isFirebaseConfigured = invalidReasons.length === 0;

export const firebaseConfigStatus = Object.freeze({
  configured: isFirebaseConfigured,
  projectId: projectId || null,
  authDomain: authDomain || null,
  missingEnvVars: missingFirebaseEnvVars,
  error:
    invalidReasons.length > 0
      ? `Firebase configuration issue (${invalidReasons.join('; ')}).`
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
