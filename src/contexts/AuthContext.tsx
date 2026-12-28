import type { User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  firebaseConfigStatus,
  getFirebaseAuth,
  isFirebaseConfigured,
} from '../services/firebaseConfig';
import {
  completeGoogleRedirectIfPending,
  getFirebaseIdToken,
  mapFirebaseUserToStudioUser,
  signInAsGuestAnonymous,
  signInWithGooglePopup,
  signOutFromFirebase,
  subscribeToFirebaseAuth,
  updateFirebaseDisplayName,
  upgradeGuestAccountToGoogle,
} from '../services/firebaseAuthService';
import type { StudioUser } from '../types/studio';

export interface AuthContextValue {
  firebaseUser: User | null;
  authUser: StudioUser | null;
  authLoading: boolean;
  authError: string | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  firebaseConfigured: boolean;
  missingEnvVars: string[];
  firebaseProjectId: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<StudioUser>;
  continueAsGuest: () => Promise<StudioUser>;
  upgradeGuestToGoogle: () => Promise<StudioUser>;
  updateDisplayName: (name: string) => Promise<StudioUser>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authUser, setAuthUser] = useState<StudioUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    let redirectSettled = false;
    let authEventReceived = false;

    const maybeFinishLoading = () => {
      if (!cancelled && redirectSettled && authEventReceived) {
        setAuthLoading(false);
      }
    };

    void completeGoogleRedirectIfPending()
      .then((redirectUser) => {
        if (cancelled) return;
        if (redirectUser) {
          setFirebaseUser(getFirebaseAuth()?.currentUser ?? null);
          setAuthUser(redirectUser);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setAuthError(
          err instanceof Error ? err.message : 'Unable to complete Google sign-in.'
        );
      })
      .finally(() => {
        redirectSettled = true;
        maybeFinishLoading();
      });

    const unsubscribe = subscribeToFirebaseAuth((fbUser) => {
      if (cancelled) return;
      setFirebaseUser(fbUser);
      setAuthUser(fbUser ? mapFirebaseUserToStudioUser(fbUser) : null);
      authEventReceived = true;
      maybeFinishLoading();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const mapped = await signInWithGooglePopup();
      setAuthUser(mapped);
      return mapped;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(message);
      throw err;
    }
  }, []);

  const continueAsGuest = useCallback(async () => {
    setAuthError(null);
    try {
      const mapped = await signInAsGuestAnonymous();
      setAuthUser(mapped);
      return mapped;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to start Guest Mode.';
      setAuthError(message);
      throw err;
    }
  }, []);

  const upgradeGuestToGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const mapped = await upgradeGuestAccountToGoogle();
      setAuthUser(mapped);
      return mapped;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to upgrade guest account.';
      setAuthError(message);
      throw err;
    }
  }, []);

  const updateDisplayName = useCallback(async (name: string) => {
    setAuthError(null);
    try {
      const updated = await updateFirebaseDisplayName(name);
      setAuthUser(updated);
      return updated;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to update display name.';
      setAuthError(message);
      throw err;
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await signOutFromFirebase();
    setFirebaseUser(null);
    setAuthUser(null);
  }, []);

  const getIdToken = useCallback(
    (forceRefresh = false) => getFirebaseIdToken(forceRefresh),
    []
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      authUser,
      authLoading,
      authError,
      isAuthenticated: Boolean(authUser),
      isGuest: Boolean(authUser?.accountType === 'anonymous'),
      firebaseConfigured: isFirebaseConfigured,
      missingEnvVars: firebaseConfigStatus.missingEnvVars,
      firebaseProjectId: firebaseConfigStatus.projectId,
      clearAuthError,
      signInWithGoogle,
      continueAsGuest,
      upgradeGuestToGoogle,
      updateDisplayName,
      getIdToken,
      signOut,
    }),
    [
      firebaseUser,
      authUser,
      authLoading,
      authError,
      clearAuthError,
      signInWithGoogle,
      continueAsGuest,
      upgradeGuestToGoogle,
      updateDisplayName,
      getIdToken,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
