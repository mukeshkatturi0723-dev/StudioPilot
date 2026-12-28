import { ArrowRight, Compass, FolderOpen, Layers, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useStudio } from '../../state/StudioContext';
import { StudioLogo } from '../brand/StudioLogo';

export function FirstVisitWelcome() {
  const { enterAsGuest, openAuth, resolvedTheme, setTheme, showToast } = useStudio();
  const { firebaseConfigured } = useAuth();
  const [enteringGuest, setEnteringGuest] = useState(false);

  const handleGuestClick = async () => {
    if (!firebaseConfigured) {
      openAuth('signin');
      return;
    }
    setEnteringGuest(true);
    try {
      await enterAsGuest();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not start Guest Mode.',
        'error'
      );
    } finally {
      setEnteringGuest(false);
    }
  };

  return (
    <div
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-y-auto px-5 py-8 sm:px-6 sm:py-12"
      style={{ backgroundColor: 'var(--sp-bg)', color: 'var(--sp-text)' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-40 left-1/2 h-96 w-[640px] -translate-x-1/2 rounded-full blur-[140px]"
        style={{
          background:
            resolvedTheme === 'dark'
              ? 'radial-gradient(circle, rgba(139,92,246,0.18), rgba(59,130,246,0.08) 60%, transparent 100%)'
              : 'radial-gradient(circle, rgba(99,102,241,0.12), rgba(59,130,246,0.04) 60%, transparent 100%)',
        }}
      />

      <div className="relative z-10 flex w-full max-w-2xl flex-col">
        <div className="flex flex-col items-center text-center">
          <StudioLogo variant="stacked" size="lg" showTagline />

          <h1
            className="font-serif-display mt-6 text-3xl leading-[1.08] tracking-tight sm:mt-8 sm:text-5xl"
            style={{ color: 'var(--sp-text)' }}
          >
            Your calm, intelligent creative workspace.
          </h1>
          <p
            className="mt-3 max-w-lg text-xs leading-relaxed sm:mt-4 sm:text-sm"
            style={{ color: 'var(--sp-text-secondary)' }}
          >
            Generate studio-grade visuals, refine images effortlessly, explore festival & campaign templates, and organize projects in one focused space.
          </p>
        </div>

        {/* Primary Login / Guest Actions — placed above feature cards on mobile so always visible without scrolling */}
        <div className="order-2 mt-6 flex flex-col items-stretch justify-center gap-3 sm:order-3 sm:mt-8 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => openAuth('signin')}
            className="sp-accent-btn inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-medium transition-all"
          >
            Sign In with Google
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={enteringGuest}
            onClick={() => void handleGuestClick()}
            className="sp-hover inline-flex items-center justify-center gap-2 rounded-xl border px-6 py-3 text-sm font-medium transition-colors disabled:opacity-60"
            style={{
              borderColor: 'var(--sp-border-strong)',
              backgroundColor: 'var(--sp-elevated)',
              color: 'var(--sp-text)',
            }}
          >
            {enteringGuest && <Loader2 className="h-4 w-4 animate-spin" />}
            Continue as Guest
          </button>
        </div>

        <p className="order-3 mt-4 text-center text-xs sm:order-4 sm:mt-5" style={{ color: 'var(--sp-text-muted)' }}>
          Guest sessions get full workspace access via Firebase Anonymous Auth. Upgrade to Google anytime without losing your work.
        </p>

        <div className="order-4 mt-6 grid grid-cols-1 gap-2.5 sm:order-2 sm:mt-9 sm:grid-cols-3 sm:gap-3">
          {[
            {
              icon: Layers,
              title: 'Create & Edit',
              desc: 'Auto Smart Route across 6 image models with reference editing.',
            },
            {
              icon: Compass,
              title: 'Explore Templates',
              desc: 'Design, Festival, Celebrations, and Creative templates with editable prompts.',
            },
            {
              icon: FolderOpen,
              title: 'Save & Organize',
              desc: 'Search creations and sync your projects securely in Firestore.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border p-3.5 text-left sm:p-4"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-border)',
                }}
              >
                <Icon className="h-4 w-4" style={{ color: 'var(--sp-accent)' }} />
                <h2 className="mt-2 text-xs font-semibold sm:mt-2.5" style={{ color: 'var(--sp-text)' }}>
                  {item.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--sp-text-muted)' }}>
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="order-5 mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            className="text-xs transition-opacity hover:opacity-80"
            style={{ color: 'var(--sp-text-muted)' }}
          >
            Switch to {resolvedTheme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>
      </div>
    </div>
  );
}
