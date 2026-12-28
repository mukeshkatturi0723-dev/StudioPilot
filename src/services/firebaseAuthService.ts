import {
  browserLocalPersistence,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithPopup,
  linkWithRedirect,
  onIdTokenChanged,
  setPersistence,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import type { StudioAccountType, StudioUser } from '../types/studio';
import {
  firebaseConfigStatus,
  getFirebaseAuth,
  isFirebaseConfigured,
} from './firebaseConfig';

export interface AuthCodedError extends Error {
  code?: string;
}

function assertFirebaseConfigured() {
  const auth = getFirebaseAuth();
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      firebaseConfigStatus.error ||
        `Firebase is not configured. Missing: ${firebaseConfigStatus.missingEnvVars.join(', ')}.`
    );
  }
  return auth;
}

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

const REDIRECT_PENDING_KEY = 'studiopilot_google_redirect_pending';
let pendingRedirectPromise: Promise<StudioUser | null> | null = null;

function markRedirectPending() {
  try {
    window.sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

function consumeRedirectPending(): boolean {
  try {
    const hadPending = window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
    window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    return hadPending;
  } catch {
    return false;
  }
}

function isPopupUnsupportedInEnvironment(err: unknown): boolean {
  const code = (err as { code?: string } | undefined)?.code ?? '';
  return code === 'auth/operation-not-supported-in-this-environment';
}

export async function completeGoogleRedirectIfPending(): Promise<StudioUser | null> {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  if (pendingRedirectPromise) {
    return pendingRedirectPromise;
  }

  pendingRedirectPromise = (async () => {
    const hadPendingRedirect = consumeRedirectPending();
    try {
      const result = await getRedirectResult(auth);
      if (result?.user) {
        await result.user.getIdToken(true);
        return mapFirebaseUserToStudioUser(result.user);
      }
      if (hadPendingRedirect && !auth.currentUser) {
        throw new Error(
          'Google sign-in did not complete after redirecting because your browser blocked cross-site sign-in storage. Please allow popups for this site or open StudioPilot in Chrome/Safari and try again.'
        );
      }
      return null;
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes('cross-site sign-in storage')
      ) {
        throw err;
      }
      throw formatFirebaseAuthError(err, 'Could not complete Google sign-in.');
    }
  })();

  return pendingRedirectPromise;
}

export function deriveAccountType(fbUser: User): StudioAccountType {
  if (fbUser.isAnonymous) return 'anonymous';
  const hasGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');
  if (hasGoogle) return 'google';
  return 'email';
}

export function mapFirebaseUserToStudioUser(fbUser: User): StudioUser {
  const accountType = deriveAccountType(fbUser);
  const email = fbUser.email?.trim().toLowerCase() ?? '';
  const displayName =
    fbUser.displayName?.trim() ||
    (accountType === 'anonymous'
      ? 'Guest Creator'
      : email
        ? email.split('@')[0]
        : 'Creator');
  const photoURL =
    fbUser.photoURL && fbUser.photoURL.startsWith('https://')
      ? fbUser.photoURL
      : null;

  return {
    id: fbUser.uid,
    uid: fbUser.uid,
    email,
    name: displayName,
    displayName,
    avatarUrl: photoURL,
    photoURL,
    provider: accountType,
    accountType,
    emailVerified: fbUser.emailVerified,
    onboardingCompleted: false,
    createdAt: fbUser.metadata.creationTime
      ? new Date(fbUser.metadata.creationTime).toISOString()
      : new Date().toISOString(),
  };
}

export function formatFirebaseAuthError(
  err: unknown,
  fallbackMessage: string
): AuthCodedError {
  const raw = err as { code?: string; message?: string } | undefined;
  const code = raw?.code ?? 'auth/unknown';

  const make = (message: string): AuthCodedError => {
    const error = new Error(message) as AuthCodedError;
    error.code = code;
    return error;
  };

  switch (code) {
    case 'auth/popup-closed-by-user':
      return make('Sign-in popup was closed before finishing. Please try again.');
    case 'auth/popup-blocked':
      return make(
        'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
      );
    case 'auth/cancelled-popup-request':
      return make('Another sign-in popup was opened. Please complete the active window.');
    case 'auth/unauthorized-domain':
      return make(
        'This domain is not authorized in Firebase Authentication. Add it under Firebase Console → Authentication → Settings → Authorized domains (without protocol or port).'
      );
    case 'auth/operation-not-allowed':
      return make(
        'This sign-in method is not enabled yet. Enable Google and Anonymous sign-in under Firebase Console → Authentication → Sign-in method.'
      );
    case 'auth/credential-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return make(
        'This Google account is already linked to another StudioPilot profile. Sign out of Guest Mode and sign in directly with Google to access that account.'
      );
    case 'auth/network-request-failed':
      return make('Network error while connecting to Firebase. Check your connection and retry.');
    case 'auth/too-many-requests':
      return make('Too many attempts. Please wait a moment and try again.');
    case 'auth/user-token-expired':
    case 'auth/id-token-expired':
      return make('Your session expired. Please sign in again.');
    case 'auth/user-disabled':
      return make('This account has been disabled.');
    case 'auth/api-keys-are-not-supported-by-this-api':
      return make(
        'Firebase Auth rejected the API key for this request (auth/api-keys-are-not-supported-by-this-api). Verify VITE_FIREBASE_API_KEY belongs to your Firebase Web App and that Identity Toolkit API + Google/Anonymous providers are enabled.'
      );
    case 'auth/invalid-api-key':
      return make(
        'The configured VITE_FIREBASE_API_KEY is invalid. Check your Firebase Web App configuration.'
      );
    case 'auth/app-not-authorized':
      return make(
        'This app is not authorized to use Firebase Authentication. Verify VITE_FIREBASE_APP_ID and Authorized Domains in Firebase Console.'
      );
    default:
      return make(raw?.message || fallbackMessage);
  }
}

export function subscribeToFirebaseAuth(
  listener: (user: User | null) => void
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    listener(null);
    return () => {};
  }
  return onIdTokenChanged(auth, listener);
}

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const auth = getFirebaseAuth();
  const current = auth?.currentUser;
  if (!current) return null;
  try {
    return await current.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function signInWithGooglePopup(): Promise<StudioUser> {
  const auth = assertFirebaseConfigured();
  const provider = createGoogleProvider();
  try {
    await setPersistence(auth, browserLocalPersistence);
    const credential = await signInWithPopup(auth, provider);
    return mapFirebaseUserToStudioUser(credential.user);
  } catch (err) {
    if (isPopupUnsupportedInEnvironment(err)) {
      markRedirectPending();
      await signInWithRedirect(auth, provider);
      return new Promise<StudioUser>(() => {});
    }
    throw formatFirebaseAuthError(err, 'Could not sign in with Google right now.');
  }
}

export async function signInAsGuestAnonymous(): Promise<StudioUser> {
  const auth = assertFirebaseConfigured();
  try {
    await setPersistence(auth, browserLocalPersistence);
    if (auth.currentUser) {
      return mapFirebaseUserToStudioUser(auth.currentUser);
    }
    const credential = await signInAnonymously(auth);
    return mapFirebaseUserToStudioUser(credential.user);
  } catch (err) {
    throw formatFirebaseAuthError(err, 'Could not start Guest Mode right now.');
  }
}

/**
 * Upgrades an active Firebase Anonymous Guest account to a permanent Google account
 * using Firebase Account Linking (`linkWithPopup`).
 * Preserves the exact same Firebase `uid`, keeping all projects, conversations,
 * messages, generations, and preferences seamlessly intact.
 */
export async function upgradeGuestAccountToGoogle(): Promise<StudioUser> {
  const auth = assertFirebaseConfigured();
  const current = auth.currentUser;
  if (!current) {
    return signInWithGooglePopup();
  }
  if (!current.isAnonymous) {
    return mapFirebaseUserToStudioUser(current);
  }

  const provider = createGoogleProvider();
  try {
    const result = await linkWithPopup(current, provider);
    await result.user.getIdToken(true);
    return mapFirebaseUserToStudioUser(result.user);
  } catch (err) {
    if (isPopupUnsupportedInEnvironment(err)) {
      markRedirectPending();
      await linkWithRedirect(current, provider);
      return new Promise<StudioUser>(() => {});
    }
    throw formatFirebaseAuthError(
      err,
      'Could not link your Google account. Please try again.'
    );
  }
}

export async function updateFirebaseDisplayName(displayName: string): Promise<StudioUser> {
  const auth = assertFirebaseConfigured();
  const current = auth.currentUser;
  if (!current) {
    throw new Error('No active user session found.');
  }
  const trimmed = displayName.trim();
  if (!trimmed) {
    throw new Error('Display name cannot be empty.');
  }
  try {
    await updateProfile(current, { displayName: trimmed });
    await current.reload();
    return mapFirebaseUserToStudioUser(auth.currentUser ?? current);
  } catch (err) {
    throw formatFirebaseAuthError(err, 'Could not update your display name.');
  }
}

export async function signOutFromFirebase(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  try {
    await firebaseSignOut(auth);
  } catch (err) {
    throw formatFirebaseAuthError(err, 'Could not sign out cleanly.');
  }
}
