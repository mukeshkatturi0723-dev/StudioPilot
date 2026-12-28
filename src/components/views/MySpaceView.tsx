import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Loader2,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  Snowflake,
  Sparkles,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { apiClient } from '../../services/apiClient';
import { useStudio } from '../../state/StudioContext';
import type { ThemePreference } from '../../types/studio';
import { InstallAppModal } from '../layout/InstallAppModal';

/**
 * Single canonical MySpace view consolidating Profile, Appearance, PWA Install,
 * and confirmed Account Actions (Sign Out, Clear Chat History, Delete Account).
 */
export function MySpaceView() {
  const {
    user,
    authConfig,
    conversations,
    allCreations,
    projects,
    preferences,
    resolvedTheme,
    setTheme,
    setReducedMotion,
    setWinterMode,
    winterModeActive,
    reopenOnboarding,
    clearAllConversations,
    openAuth,
    updateProfileName,
    completeAuthSignIn,
    signOut,
    setActiveView,
    showToast,
  } = useStudio();
  const { isGuest, upgradeGuestToGoogle, firebaseConfigured } = useAuth();
  const pwa = usePwaInstall();

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [upgrading, setUpgrading] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  // Explicit confirmation dialogs for destructive account actions
  const [clearHistoryOpen, setClearHistoryOpen] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleSaveName = async () => {
    if (!nameInput.trim()) return;
    await updateProfileName(nameInput.trim());
    setEditingName(false);
  };

  const handleUpgradeGuest = async () => {
    setUpgrading(true);
    try {
      const upgraded = await upgradeGuestToGoogle();
      await completeAuthSignIn({ user: upgraded, upgradedFromGuest: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not link Google account.', 'error');
    } finally {
      setUpgrading(false);
    }
  };

  const handleConfirmClearHistory = async () => {
    setClearingHistory(true);
    try {
      await apiClient.clearAllConversationsOnServer();
      clearAllConversations();
      setClearHistoryOpen(false);
      showToast('Chat history cleared. Your profile and saved projects remain intact.', 'success');
    } finally {
      setClearingHistory(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeletingAccount(true);
    try {
      const res = await apiClient.deleteAccountOnServer();
      if (!res.ok) {
        showToast(res.message, 'error');
        setDeletingAccount(false);
        return;
      }
      setDeleteAccountOpen(false);
      setDeleteConfirmText('');
      await signOut();
      showToast('Your account and associated data have been deleted.', 'info');
    } finally {
      setDeletingAccount(false);
    }
  };

  const themeModes: Array<{ id: ThemePreference; label: string; icon: typeof Moon }> = [
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-8 pb-8">
        <div>
          <h1 className="font-serif-display text-3xl tracking-tight sm:text-4xl" style={{ color: 'var(--sp-text)' }}>
            MySpace
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--sp-text-secondary)' }}>
            Your profile, workspace preferences, app installation, and account controls.
          </p>
        </div>

        {/* Guest upgrade banner */}
        {user && isGuest && (
          <div
            className="flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between"
            style={{ backgroundColor: 'var(--sp-accent-soft)', borderColor: 'var(--sp-accent-border)' }}
          >
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--sp-accent)' }}>
                <Sparkles className="h-3.5 w-3.5" />
                Guest Mode Active
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
                Upgrade to a Google account to preserve your projects and chats across devices without losing current work.
              </p>
            </div>
            <button
              type="button"
              disabled={upgrading || !firebaseConfigured}
              onClick={() => void handleUpgradeGuest()}
              className="sp-accent-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {upgrading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Upgrade to Google
            </button>
          </div>
        )}

        {/* 1. PROFILE */}
        <section
          className="space-y-5 rounded-2xl border p-5 sm:p-6"
          style={{ backgroundColor: 'var(--sp-elevated-solid)', borderColor: 'var(--sp-border)' }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-14 w-14 shrink-0 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border text-lg font-semibold uppercase"
                  style={{
                    backgroundColor: 'var(--sp-accent-soft)',
                    borderColor: 'var(--sp-accent-border)',
                    color: 'var(--sp-text)',
                  }}
                >
                  {user ? user.name.slice(0, 1) : <User className="h-6 w-6" />}
                </div>
              )}
              <div>
                {editingName && user ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveName();
                      }}
                      className="min-w-0 rounded-lg border px-2.5 py-1 text-sm font-semibold focus:outline-none"
                      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-accent-border)', color: 'var(--sp-text)' }}
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveName()}
                      className="sp-accent-btn flex h-7 w-7 items-center justify-center rounded-lg"
                      aria-label="Save display name"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold" style={{ color: 'var(--sp-text)' }}>
                      {user ? user.name : 'Not Signed In'}
                    </h2>
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setNameInput(user.name);
                          setEditingName(true);
                        }}
                        className="text-[11px] font-medium hover:opacity-80"
                        style={{ color: 'var(--sp-accent)' }}
                      >
                        Edit
                      </button>
                    )}
                  </div>
                )}
                <p className="mt-0.5 text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                  {user
                    ? isGuest
                      ? 'Guest session'
                      : user.email
                    : 'Sign in with Google or continue as Guest'}
                </p>
              </div>
            </div>

            {!user && (
              <button
                type="button"
                onClick={() => openAuth('signin')}
                className="sp-accent-btn inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </button>
            )}
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t pt-3.5 text-xs"
            style={{ borderColor: 'var(--sp-border)' }}
          >
            <span style={{ color: 'var(--sp-text-secondary)' }}>
              {allCreations.length} creations · {projects.length} projects · {authConfig.dbPersistentCloud ? 'Cloud synced' : 'Local'}
            </span>
            {allCreations.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveView('creations')}
                className="font-medium hover:opacity-80"
                style={{ color: 'var(--sp-accent)' }}
              >
                View gallery →
              </button>
            )}
          </div>
        </section>

        {/* 2. SETTINGS */}
        <section
          data-tour="appearance-settings"
          className="space-y-5 border-b pb-7"
          style={{ borderColor: 'var(--sp-border)' }}
        >
          <h2 className="text-sm font-semibold" style={{ color: 'var(--sp-text)' }}>
            Appearance
          </h2>

          <div className="space-y-3">
            <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Theme</span>
            <div className="grid grid-cols-3 gap-2.5 sm:max-w-md">
              {themeModes.map((t) => {
                const Icon = t.icon;
                const active = preferences.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className="flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--sp-accent-soft)' : 'var(--sp-elevated-solid)',
                      borderColor: active ? 'var(--sp-accent-border)' : 'var(--sp-border)',
                      color: active ? 'var(--sp-accent)' : 'var(--sp-text-secondary)',
                    }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {resolvedTheme === 'dark' && (
              <label className="flex cursor-pointer items-center justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Snowflake className="mt-0.5 h-4 w-4 shrink-0" style={{ color: winterModeActive ? 'var(--sp-accent)' : 'var(--sp-text-muted)' }} />
                  <div>
                    <p className="text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
                      Subtle ambient snow
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                      Optional delicate drifting decoration in dark mode.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.winterModeEnabled}
                  onChange={(e) => setWinterMode(e.target.checked)}
                  className="h-4 w-4"
                  style={{ accentColor: 'var(--sp-accent)' }}
                />
              </label>
            )}

            <label className="flex cursor-pointer items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium" style={{ color: 'var(--sp-text)' }}>Reduce motion</p>
                <p className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>Minimize transitions and disable decorative animation.</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="h-4 w-4"
                style={{ accentColor: 'var(--sp-accent)' }}
              />
            </label>
          </div>
        </section>

        {/* 3. INSTALL APP (PWA) */}
        <section className="flex flex-col gap-3 border-b pb-7 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'var(--sp-border)' }}>
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--sp-text)' }}>
              Install App
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--sp-text-muted)' }}>
              {pwa.isInstalled
                ? 'StudioPilot is installed as a web app on this device.'
                : 'Install as a Progressive Web App on Desktop, Android, or iOS Safari.'}
            </p>
          </div>
          {pwa.isInstalled ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium" style={{ backgroundColor: 'var(--sp-success-soft)', color: 'var(--sp-success)' }}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Installed
            </span>
          ) : (
            <button
              type="button"
              onClick={async () => {
                if (pwa.canInstall) {
                  const ok = await pwa.promptInstall();
                  if (ok) showToast('StudioPilot installed.', 'success');
                  return;
                }
                setInstallModalOpen(true);
              }}
              className="sp-accent-btn inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Install StudioPilot
            </button>
          )}
        </section>

        {/* 4. ACCOUNT ACTIONS */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--sp-text)' }}>
            Account Actions
          </h2>

          <div className="space-y-2.5">
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)' }}
            >
              <div>
                <p className="text-xs font-medium" style={{ color: 'var(--sp-text)' }}>Clear Chat History</p>
                <p className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                  Deletes your {conversations.length} conversation{conversations.length === 1 ? '' : 's'}. Your profile and {projects.length} saved project{projects.length === 1 ? '' : 's'} remain intact.
                </p>
              </div>
              <button
                type="button"
                disabled={conversations.length === 0}
                onClick={() => setClearHistoryOpen(true)}
                className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40"
                style={{ borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear History
              </button>
            </div>

            {user && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5"
                style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)' }}
              >
                <div>
                  <p className="text-xs font-medium" style={{ color: 'var(--sp-text)' }}>Sign Out</p>
                  <p className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                    Signs you out and clears the local authenticated session.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium"
                  style={{ borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            )}

            {user && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5"
                style={{ backgroundColor: 'var(--sp-danger-soft)', borderColor: 'transparent' }}
              >
                <div>
                  <p className="text-xs font-semibold" style={{ color: 'var(--sp-danger)' }}>Delete Account</p>
                  <p className="text-[11px]" style={{ color: 'var(--sp-text-secondary)' }}>
                    Permanently deletes your Firebase account, profile, {conversations.length} chats, {allCreations.length} creations, and {projects.length} projects.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteAccountOpen(true)}
                  className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--sp-danger)' }}
                >
                  Delete Account
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={reopenOnboarding}
              className="sp-hover inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text-secondary)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay intro tour
            </button>
          </div>
        </section>
      </div>

      {/* Clear Chat History Confirmation Modal */}
      {clearHistoryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Clear chat history confirmation"
          onClick={() => setClearHistoryOpen(false)}
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'var(--sp-overlay)' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border p-6"
            style={{ backgroundColor: 'var(--sp-elevated-solid)', borderColor: 'var(--sp-border-strong)', boxShadow: 'var(--sp-shadow-lg)' }}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--sp-warning)' }} />
              <div>
                <h3 className="text-sm font-semibold" style={{ color: 'var(--sp-text)' }}>Clear all chat history?</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
                  This removes all {conversations.length} conversations and messages from your workspace. Your account, profile, and {projects.length} saved projects will not be deleted.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClearHistoryOpen(false)}
                className="sp-hover rounded-lg px-3.5 py-2 text-xs font-medium"
                style={{ color: 'var(--sp-text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearingHistory}
                onClick={() => void handleConfirmClearHistory()}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--sp-danger)' }}
              >
                {clearingHistory && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Clear History
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Confirmation Modal */}
      {deleteAccountOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete account confirmation"
          onClick={() => setDeleteAccountOpen(false)}
          className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'var(--sp-overlay)' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border p-6"
            style={{ backgroundColor: 'var(--sp-elevated-solid)', borderColor: 'var(--sp-danger)', boxShadow: 'var(--sp-shadow-lg)' }}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--sp-danger)' }} />
              <div>
                <h3 className="text-sm font-semibold" style={{ color: 'var(--sp-text)' }}>Permanently delete account?</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
                  This permanently removes your Firebase Authentication account, profile, preferences, conversations, generations, and projects. This action cannot be undone.
                </p>
              </div>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium" style={{ color: 'var(--sp-text-secondary)' }}>
                Type <strong style={{ color: 'var(--sp-text)' }}>DELETE</strong> to confirm
              </span>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteAccountOpen(false);
                  setDeleteConfirmText('');
                }}
                className="sp-hover rounded-lg px-3.5 py-2 text-xs font-medium"
                style={{ color: 'var(--sp-text-secondary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={() => void handleConfirmDeleteAccount()}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
                style={{ backgroundColor: 'var(--sp-danger)' }}
              >
                {deletingAccount && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      <InstallAppModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
    </div>
  );
}
