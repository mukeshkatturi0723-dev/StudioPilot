import { useState } from 'react';
import { Info, Loader2, ShieldCheck, UserRound, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../state/StudioContext';
import { StudioLogo } from '../brand/StudioLogo';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.2 7.19 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.04A7.19 7.19 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.02A11.98 11.98 0 0 0 0 12c0 1.93.46 3.76 1.02 5.18l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.8 1.02 6.82l4.01 3.14c.98-2.94 3.73-5.13 6.97-5.13Z"
      />
    </svg>
  );
}

export function AuthModal() {
  const {
    authOpen,
    setAuthOpen,
    authConfig,
    completeAuthSignIn,
    hasEnteredWorkspace,
    enterAsGuest,
  } = useStudio();
  const {
    isGuest,
    authError,
    clearAuthError,
    signInWithGoogle,
    upgradeGuestToGoogle,
    firebaseConfigured,
    missingEnvVars,
  } = useAuth();

  const [submitting, setSubmitting] = useState<'google' | 'guest' | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'info' | 'success';
    text: string;
  } | null>(null);

  if (!authOpen) return null;

  const handleGoogleAction = async () => {
    if (submitting !== null) return;
    clearAuthError();
    setFeedback(null);
    setSubmitting('google');
    try {
      const signedInUser = isGuest
        ? await upgradeGuestToGoogle()
        : await signInWithGoogle();
      await completeAuthSignIn({ user: signedInUser, upgradedFromGuest: isGuest });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to sign in with Google.',
      });
    } finally {
      setSubmitting(null);
    }
  };

  const handleGuestAction = async () => {
    if (submitting !== null) return;
    clearAuthError();
    setFeedback(null);
    setSubmitting('guest');
    try {
      await enterAsGuest();
      setAuthOpen(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to start Guest Mode.',
      });
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="StudioPilot Account"
      onClick={() => setAuthOpen(false)}
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
      style={{ backgroundColor: 'var(--sp-overlay)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border p-7 sm:p-8"
        style={{
          backgroundColor: 'var(--sp-elevated)',
          borderColor: 'var(--sp-border-strong)',
          boxShadow: 'var(--sp-shadow-lg)',
        }}
      >
        <button
          type="button"
          onClick={() => setAuthOpen(false)}
          aria-label="Close"
          className="sp-hover absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ color: 'var(--sp-text-muted)' }}
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-6 flex flex-col items-center text-center">
          <StudioLogo variant="stacked" size="md" showTagline />
          <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
            {isGuest
              ? 'Upgrade your Guest session to Google. All your projects, chats, and creations stay linked to your account.'
              : 'Sign in with Google or continue instantly as a Guest with full workspace access.'}
          </p>
        </div>

        {/* Honest configuration notice if Firebase web env vars aren't configured yet */}
        {!firebaseConfigured && (
          <div
            className="mb-4 flex items-start gap-2 rounded-xl border px-3.5 py-3 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--sp-warning-soft)',
              borderColor: 'transparent',
              color: 'var(--sp-warning)',
            }}
          >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {authConfig.configError ||
                `Firebase setup required. Missing: ${missingEnvVars.join(', ')}. Add these keys to your .env file to enable Google Sign-In and Anonymous Guest Mode.`}
            </span>
          </div>
        )}

        {(feedback || authError) && (
          <div
            className="mb-4 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs leading-relaxed"
            style={{
              backgroundColor:
                !feedback || feedback.type === 'error'
                  ? 'var(--sp-danger-soft)'
                  : feedback.type === 'success'
                    ? 'var(--sp-success-soft)'
                    : 'var(--sp-surface)',
              color:
                !feedback || feedback.type === 'error'
                  ? 'var(--sp-danger)'
                  : feedback.type === 'success'
                    ? 'var(--sp-success)'
                    : 'var(--sp-text-secondary)',
            }}
          >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{feedback?.text ?? authError}</span>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={submitting !== null || !firebaseConfigured}
            onClick={() => void handleGoogleAction()}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium transition-opacity hover:opacity-95 disabled:opacity-50"
            style={{
              backgroundColor: '#ffffff',
              borderColor: 'rgba(15, 23, 42, 0.14)',
              color: '#1f2937',
            }}
          >
            {submitting === 'google' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <GoogleMark />
            )}
            {isGuest ? 'Upgrade Guest to Google' : 'Continue with Google'}
          </button>

          {!isGuest && (
            <button
              type="button"
              disabled={submitting !== null || !firebaseConfigured}
              onClick={() => void handleGuestAction()}
              className="sp-hover flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors disabled:opacity-50"
              style={{
                borderColor: 'var(--sp-border-strong)',
                backgroundColor: 'var(--sp-surface)',
                color: 'var(--sp-text)',
              }}
            >
              {submitting === 'guest' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserRound className="h-4 w-4" style={{ color: 'var(--sp-accent)' }} />
              )}
              {hasEnteredWorkspace ? 'Stay in Guest Mode' : 'Continue as Guest'}
            </button>
          )}
        </div>

        <div
          className="mt-5 flex items-center justify-center gap-1.5 text-[11px]"
          style={{ color: 'var(--sp-text-muted)' }}
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sp-success)' }} />
          <span>Secured by Firebase Authentication & Cloud Firestore</span>
        </div>
      </div>
    </div>
  );
}
