import 'dotenv/config';

export type FirebaseCredentialSource =
  | 'service-account-json'
  | 'service-account-fields'
  | 'google-application-credentials'
  | 'adc'
  | 'none';

export interface ServerConfig {
  port: number;
  corsOrigins: string[];
  falKeyConfigured: boolean;
  reasoningConfigured: boolean;
  reasoningProvider: 'openai' | 'gemini' | null;
  firebaseProjectId: string | null;
  firebaseCredentialSource: FirebaseCredentialSource;
  authConfigured: boolean;
  dbProvider: 'firestore';
  dbPersistentCloud: boolean;
  rateLimitMaxPerMin: number;
}

function detectFirebaseCredentialSource(): FirebaseCredentialSource {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson && rawJson.length > 0) return 'service-account-json';

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (clientEmail && privateKey) return 'service-account-fields';

  const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (gac && gac.length > 0) return 'google-application-credentials';

  // Cloud environments (Cloud Run, App Engine, etc.) provide ADC automatically
  if (process.env.K_SERVICE || process.env.GOOGLE_CLOUD_PROJECT) return 'adc';

  return 'none';
}

export function getServerConfig(): ServerConfig {
  const port = Number(process.env.PORT) || 3001;
  const rawOrigins = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const originSet = new Set(
    rawOrigins
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  );

  // Automatically allow Vercel deployment & preview origins when running on Vercel
  if (process.env.VERCEL_URL?.trim()) {
    originSet.add(`https://${process.env.VERCEL_URL.trim()}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    originSet.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`);
  }

  const corsOrigins = Array.from(originSet);

  const falKey = process.env.FAL_KEY?.trim() ?? '';
  const openAiKey = process.env.OPENAI_API_KEY?.trim() ?? '';
  const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const reasoningProvider: 'openai' | 'gemini' | null =
    geminiKey.length > 0 ? 'gemini' : openAiKey.length > 0 ? 'openai' : null;

  // Non-secret project ID may fall back to VITE_FIREBASE_PROJECT_ID for local convenience.
  // Service account credentials are NEVER read from VITE_* variables.
  const firebaseProjectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    null;

  const firebaseCredentialSource = detectFirebaseCredentialSource();
  const authConfigured = Boolean(
    firebaseProjectId || firebaseCredentialSource !== 'none'
  );
  const dbPersistentCloud = Boolean(
    firebaseProjectId && firebaseCredentialSource !== 'none'
  );

  const rateLimitMaxPerMin = Math.max(
    1,
    Number(process.env.RATE_LIMIT_MAX_PER_MIN) || 30
  );

  return {
    port,
    corsOrigins,
    falKeyConfigured: falKey.length > 0,
    reasoningConfigured: reasoningProvider !== null,
    reasoningProvider,
    firebaseProjectId,
    firebaseCredentialSource,
    authConfigured,
    dbProvider: 'firestore',
    dbPersistentCloud,
    rateLimitMaxPerMin,
  };
}

/**
 * Retrieves the fal.ai API key strictly on the server side.
 * Never expose this value to client responses or frontend bundles.
 */
export function getFalApiKey(): string | undefined {
  const key = process.env.FAL_KEY?.trim();
  return key && key.length > 0 ? key : undefined;
}
