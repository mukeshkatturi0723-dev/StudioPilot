import fs from 'node:fs';
import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getServerConfig } from '../config/env.ts';

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;
let cachedInitError: string | null = null;

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseServiceAccountJson(raw: string): ServiceAccount {
  const trimmed = stripWrappingQuotes(raw);
  const decoded = trimmed.startsWith('{')
    ? trimmed
    : Buffer.from(trimmed, 'base64').toString('utf8');
  const parsed = JSON.parse(decoded) as Record<string, unknown>;
  const projectId = String(parsed.project_id ?? parsed.projectId ?? '').trim();
  const clientEmail = String(parsed.client_email ?? parsed.clientEmail ?? '').trim();
  const privateKey = String(parsed.private_key ?? parsed.privateKey ?? '')
    .replace(/\\n/g, '\n')
    .trim();

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT_JSON is missing required fields (project_id, client_email, private_key).'
    );
  }

  return {
    projectId,
    clientEmail,
    privateKey,
  };
}

/**
 * Initializes the Firebase Admin SDK strictly on the server side.
 * Supports:
 *   1. FIREBASE_SERVICE_ACCOUNT_JSON (raw JSON or base64-encoded JSON)
 *   2. FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
 *   3. GOOGLE_APPLICATION_CREDENTIALS (path to service account JSON file)
 *   4. Application Default Credentials (GCP runtimes)
 *   5. Project-ID-only mode (supports verifyIdToken via Google public keys; Firestore writes require credentials)
 */
export function getFirebaseAdminApp(): App | null {
  if (cachedApp) return cachedApp;
  if (getApps().length > 0) {
    cachedApp = getApps()[0];
    return cachedApp;
  }

  const config = getServerConfig();
  cachedInitError = null;

  try {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (rawJson) {
      const sa = parseServiceAccountJson(rawJson);
      cachedApp = initializeApp({
        credential: cert(sa),
        projectId: config.firebaseProjectId || sa.projectId,
      });
      return cachedApp;
    }

    const clientEmail = stripWrappingQuotes(process.env.FIREBASE_CLIENT_EMAIL ?? '');
    const privateKeyRaw = stripWrappingQuotes(process.env.FIREBASE_PRIVATE_KEY ?? '');
    if (clientEmail && privateKeyRaw && config.firebaseProjectId) {
      cachedApp = initializeApp({
        credential: cert({
          projectId: config.firebaseProjectId,
          clientEmail,
          privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
        }),
        projectId: config.firebaseProjectId,
      });
      return cachedApp;
    }

    const gacPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
    if (gacPath) {
      if (!fs.existsSync(gacPath)) {
        cachedInitError = `GOOGLE_APPLICATION_CREDENTIALS file not found at "${gacPath}".`;
        return null;
      }
      cachedApp = initializeApp({
        credential: applicationDefault(),
        projectId: config.firebaseProjectId ?? undefined,
      });
      return cachedApp;
    }

    if (config.firebaseCredentialSource === 'adc') {
      cachedApp = initializeApp({
        credential: applicationDefault(),
        projectId: config.firebaseProjectId ?? undefined,
      });
      return cachedApp;
    }

    if (config.firebaseProjectId) {
      // Allows ID token cryptographic verification via Google's public certs even
      // before a service account is attached; Firestore operations check credentials separately.
      cachedApp = initializeApp({
        projectId: config.firebaseProjectId,
      });
      return cachedApp;
    }

    return null;
  } catch (err) {
    cachedInitError =
      err instanceof Error ? err.message : 'Failed to initialize Firebase Admin SDK.';
    console.error('[Firebase Admin] Initialization error:', cachedInitError);
    return null;
  }
}

export function getFirebaseAdminAuth(): Auth | null {
  const app = getFirebaseAdminApp();
  return app ? getAuth(app) : null;
}

export function getFirebaseAdminDb(): Firestore | null {
  const config = getServerConfig();
  if (config.firebaseCredentialSource === 'none') {
    return null;
  }
  const app = getFirebaseAdminApp();
  if (!app) return null;
  if (!cachedDb) {
    cachedDb = getFirestore(app);
    try {
      cachedDb.settings({ ignoreUndefinedProperties: true });
    } catch {
      // settings() may only be called before first use
    }
  }
  return cachedDb;
}

export function getFirebaseAdminStatus() {
  const config = getServerConfig();
  return {
    projectIdConfigured: Boolean(config.firebaseProjectId),
    credentialSource: config.firebaseCredentialSource,
    authReady: Boolean(config.firebaseProjectId || config.firebaseCredentialSource !== 'none'),
    firestoreReady: Boolean(
      config.firebaseProjectId && config.firebaseCredentialSource !== 'none'
    ),
    initError: cachedInitError,
  };
}
