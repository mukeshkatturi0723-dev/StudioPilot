import { lazy, Suspense, useEffect, useState } from 'react';
import { Command, Download, Eraser, Loader2, Menu, Moon, Sun } from 'lucide-react';
import { AuthModal } from './components/auth/AuthModal';
import { FirstVisitWelcome } from './components/auth/FirstVisitWelcome';
import { StudioLogo } from './components/brand/StudioLogo';
import { ChatComposer } from './components/chat/ChatComposer';
import { MessageList } from './components/chat/MessageList';
import { HomeLanding } from './components/home/HomeLanding';
import { CommandPalette } from './components/layout/CommandPalette';
import { InstallAppModal } from './components/layout/InstallAppModal';
import { LeftSidebar } from './components/layout/LeftSidebar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { SnowfallOverlay } from './components/layout/SnowfallOverlay';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { AuthProvider } from './contexts/AuthContext';
import { usePwaInstall } from './hooks/usePwaInstall';
import { StudioProvider, useStudio } from './state/StudioContext';

const ExploreView = lazy(() =>
  import('./components/views/ExploreView').then((m) => ({ default: m.ExploreView }))
);
const ProjectsView = lazy(() =>
  import('./components/views/ProjectsView').then((m) => ({ default: m.ProjectsView }))
);
const CreationsView = lazy(() =>
  import('./components/views/CreationsView').then((m) => ({ default: m.CreationsView }))
);
const MySpaceView = lazy(() =>
  import('./components/views/MySpaceView').then((m) => ({ default: m.MySpaceView }))
);

function ViewFallback() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--sp-accent)' }} />
    </div>
  );
}

function StudioWorkspace() {
  const {
    hasEnteredWorkspace,
    authLoading,
    activeView,
    activeConversation,
    clearActiveConversation,
    setLeftSidebarOpen,
    resolvedTheme,
    setTheme,
    winterModeActive,
    toastMessage,
    showToast,
  } = useStudio();
  const pwa = usePwaInstall();
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [openingSplash, setOpeningSplash] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setOpeningSplash(false), 650);
    return () => window.clearTimeout(timer);
  }, []);

  // Global Cmd+K / Ctrl+K command palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleHeaderInstall = async () => {
    if (pwa.canInstall) {
      const ok = await pwa.promptInstall();
      if (ok) showToast('StudioPilot installed.', 'success');
      return;
    }
    setInstallModalOpen(true);
  };

  if (authLoading || openingSplash) {
    return (
      <div
        className="flex min-h-dvh w-full flex-col items-center justify-center gap-5 px-6"
        style={{ backgroundColor: 'var(--sp-bg)', color: 'var(--sp-text-secondary)' }}
      >
        <div className="animate-logo-reveal flex flex-col items-center gap-4">
          <StudioLogo variant="stacked" size="lg" showTagline />
        </div>
        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--sp-text-muted)' }}>
          <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--sp-accent)' }} />
          <span>{authLoading ? 'Restoring your StudioPilot session...' : 'Preparing your workspace...'}</span>
        </div>
      </div>
    );
  }

  if (!hasEnteredWorkspace) {
    return (
      <>
        <FirstVisitWelcome />
        <AuthModal />
      </>
    );
  }

  const hasMessages = (activeConversation?.messages.length ?? 0) > 0;

  const viewTitle =
    activeView === 'chat'
      ? hasMessages
        ? activeConversation?.title ?? 'StudioPilot'
        : ''
      : activeView === 'creations'
        ? 'Creations'
        : activeView === 'projects'
          ? 'Projects'
          : activeView === 'explore'
            ? 'Explore'
            : 'MySpace';

  return (
    <div
      className="relative flex h-dvh w-full overflow-hidden"
      style={{ backgroundColor: 'var(--sp-bg)', color: 'var(--sp-text)' }}
    >
      <SnowfallOverlay enabled={winterModeActive} />

      <LeftSidebar />

      <div className="relative z-20 flex min-w-0 flex-1 flex-col overflow-hidden">
        <header
          className="relative z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6"
          style={{
            backgroundColor: 'var(--sp-bg)',
            borderColor: hasMessages || activeView !== 'chat' ? 'var(--sp-border)' : 'transparent',
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setLeftSidebarOpen(true)}
              aria-label="Open navigation"
              className="sp-hover flex h-8 w-8 shrink-0 items-center justify-center rounded-lg lg:hidden"
              style={{ color: 'var(--sp-text-secondary)' }}
            >
              <Menu className="h-4 w-4" />
            </button>

            {viewTitle && (
              <span className="truncate text-sm font-medium" style={{ color: 'var(--sp-text-secondary)' }}>
                {viewTitle}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {activeView === 'chat' && hasMessages && (
              <button
                type="button"
                onClick={clearActiveConversation}
                title="Clear chat"
                className="sp-hover inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs transition-colors"
                style={{ color: 'var(--sp-text-secondary)' }}
              >
                <Eraser className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Quick command palette"
              title="Quick jump (Ctrl+K)"
              className="sp-hover hidden h-8 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium sm:inline-flex"
              style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text-muted)' }}
            >
              <Command className="h-3 w-3" />
              <span>K</span>
            </button>

            {!pwa.isInstalled && (
              <button
                type="button"
                onClick={() => void handleHeaderInstall()}
                aria-label="Install StudioPilot"
                title="Install StudioPilot app"
                className="sp-hover inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors"
                style={{ color: 'var(--sp-text-secondary)' }}
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="sp-hover flex h-8 w-8 items-center justify-center rounded-lg transition-colors"
              style={{ color: 'var(--sp-text-secondary)' }}
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
          {activeView === 'chat' &&
            (hasMessages ? (
              <>
                <MessageList />
                <ChatComposer />
              </>
            ) : (
              <HomeLanding />
            ))}
          <Suspense fallback={<ViewFallback />}>
            {activeView === 'creations' && <CreationsView />}
            {activeView === 'projects' && <ProjectsView />}
            {activeView === 'explore' && <ExploreView />}
            {(activeView === 'profile' || activeView === 'settings') && <MySpaceView />}
          </Suspense>
        </main>

        <MobileBottomNav />
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-slide-up fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-medium md:bottom-6"
          style={{
            backgroundColor: 'var(--sp-elevated-solid)',
            borderColor:
              toastMessage.tone === 'error'
                ? 'var(--sp-danger)'
                : toastMessage.tone === 'success'
                  ? 'var(--sp-success)'
                  : 'var(--sp-border-strong)',
            color:
              toastMessage.tone === 'error'
                ? 'var(--sp-danger)'
                : toastMessage.tone === 'success'
                  ? 'var(--sp-success)'
                  : 'var(--sp-text)',
            boxShadow: 'var(--sp-shadow-sm)',
          }}
        >
          {toastMessage.text}
        </div>
      )}

      <AuthModal />
      <OnboardingModal />
      <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <StudioProvider>
        <StudioWorkspace />
      </StudioProvider>
    </AuthProvider>
  );
}

export default App;
