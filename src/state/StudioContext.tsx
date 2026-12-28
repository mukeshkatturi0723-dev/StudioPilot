import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getFriendlyModelName, MODEL_OPTIONS } from '../data/suggestions';
import { useAuth } from '../contexts/AuthContext';
import { firebaseConfigStatus, isFirebaseConfigured } from '../services/firebaseConfig';
import {
  apiClient,
  type AgentSnapshotResponse,
  type StandardModelSnapshotResponse,
} from '../services/apiClient';
import { evaluateLocalAssistantGuard } from '../utils/assistantGuard';
import {
  getSeasonForDate,
  isWinterSeason,
} from '../utils/season';
import type {
  AgentActivityItem,
  AgentAnswerPayload,
  AnimationIntensity,
  Attachment,
  AuthConfig,
  BackendHealth,
  ChatMessage,
  Conversation,
  GenerationMode,
  GenerationSettings,
  MediaResult,
  SeasonId,
  StudioProject,
  StudioUser,
  StudioView,
  TaskStatus,
  ThemePreference,
  UserPreferences,
} from '../types/studio';

interface StudioContextValue {
  activeView: StudioView;
  setActiveView: (view: StudioView) => void;
  leftSidebarOpen: boolean;
  setLeftSidebarOpen: (open: boolean) => void;
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  authInitialTab: 'signin' | 'register' | 'forgot';
  openAuth: (tab?: 'signin' | 'register' | 'forgot') => void;

  // First-visit welcome, Firebase guest mode & Google authentication
  user: StudioUser | null;
  isGuest: boolean;
  authLoading: boolean;
  authConfig: AuthConfig;
  hasEnteredWorkspace: boolean;
  enterAsGuest: () => Promise<void>;
  completeAuthSignIn: (payload: {
    user: StudioUser;
    upgradedFromGuest?: boolean;
  }) => Promise<void>;
  updateProfileName: (name: string) => Promise<void>;
  signOut: () => Promise<void>;

  // Onboarding
  onboardingOpen: boolean;
  onboardingCompleted: boolean;
  completeOnboarding: () => void;
  reopenOnboarding: () => void;

  // Preferences, Theme & Current-Month Seasonal Atmosphere
  preferences: UserPreferences;
  resolvedTheme: 'dark' | 'light';
  detectedSeason: SeasonId;
  seasonalThemeEnabled: boolean;
  setSeasonalThemeEnabled: (enabled: boolean) => void;
  toggleSeasonalTheme: () => void;
  setAnimationIntensity: (intensity: AnimationIntensity) => void;
  setReducedMotion: (reduced: boolean) => void;
  winterSeasonAvailable: boolean;
  winterModeActive: boolean;
  setWinterMode: (enabled: boolean) => void;
  toggleFavoriteTemplate: (templateId: string) => void;
  markTemplateUsed: (templateId: string) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  setTheme: (theme: ThemePreference) => void;
  saveCurrentAsDefaults: () => void;

  // Conversations
  conversations: Conversation[];
  activeConversation: Conversation | null;
  activeConversationId: string | null;
  selectConversation: (id: string) => void;
  createNewConversation: () => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  clearActiveConversation: () => void;
  clearAllConversations: () => void;

  // Projects
  projects: StudioProject[];
  createProject: (name: string, description?: string) => StudioProject;
  renameProject: (id: string, name: string, description?: string) => void;
  deleteProject: (id: string) => void;
  addCreationToProject: (projectId: string, creationId: string) => void;
  removeCreationFromProject: (projectId: string, creationId: string) => void;

  // Composer & Generation
  composerInput: string;
  setComposerInput: (value: string) => void;
  pendingAttachments: Attachment[];
  addAttachments: (files: FileList | File[]) => Promise<void>;
  removeAttachment: (id: string) => void;
  editSourceImage: MediaResult | null;
  startEditingImage: (result: MediaResult) => void;
  useAsReferenceImage: (result: MediaResult) => void;
  clearEditSourceImage: () => void;
  selectedModel: string;
  setSelectedModel: (modelId: string) => void;
  generationMode: GenerationMode;
  setGenerationMode: (mode: GenerationMode) => void;
  settings: GenerationSettings;
  updateSettings: (patch: Partial<GenerationSettings>) => void;
  taskStatus: TaskStatus;
  isSending: boolean;
  activities: AgentActivityItem[];
  lastOutput: MediaResult | null;
  allCreations: MediaResult[];
  backendHealth: BackendHealth;
  refreshBackendHealth: () => Promise<void>;
  sendMessage: (overridePrompt?: string) => Promise<void>;
  regenerateWithModel: (prompt: string, modelId: string) => Promise<void>;
  cancelActiveRequest: () => Promise<void>;
  submitPendingAnswer: (
    messageId: string,
    responseId: string,
    inputRequestId: string,
    answer: AgentAnswerPayload
  ) => Promise<void>;
  applyPromptTemplate: (
    prompt: string,
    modelId?: string,
    aspectRatio?: GenerationSettings['aspectRatio'],
    openNewChat?: boolean
  ) => void;

  // Inbuilt human-prompt generator
  isEnhancingPrompt: boolean;
  enhanceComposerPrompt: () => Promise<void>;

  // Conversations pagination state
  conversationsHasMore: boolean;
  loadMoreConversations: () => Promise<void>;

  // Notifications / lightweight toast
  toastMessage: { text: string; tone: 'info' | 'success' | 'error' } | null;
  showToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

const STORAGE_KEY_CONVERSATIONS = 'studiopilot_conversations_v1';
const STORAGE_KEY_PREFERENCES = 'studiopilot_preferences_v1';
const STORAGE_KEY_PROJECTS = 'studiopilot_projects_v1';
const STORAGE_KEY_ONBOARDING = 'studiopilot_onboarding_v1';
const STORAGE_KEY_ENTERED = 'studiopilot_entered_v1';

const SUPPORTED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  seasonalThemeEnabled: true,
  animationIntensity: 'subtle',
  reducedMotion: false,
  winterModeEnabled: getSeasonForDate() === 'winter',
  favoriteTemplateIds: [],
  recentTemplateIds: [],
  defaultModel: 'auto',
  defaultAspectRatio: '1:1',
  defaultQuality: 'standard',
  defaultResolution: '1K',
  language: 'English',
  notificationsEnabled: true,
  rememberLastUsed: true,
};

function loadSavedConversations(): Conversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CONVERSATIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Conversation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedPreferences(): UserPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PREFERENCES);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences> & { theme?: string };
    const normalizedTheme: ThemePreference =
      parsed.theme === 'light' || parsed.theme === 'system' ? parsed.theme : 'dark';
    const animationIntensity: AnimationIntensity =
      parsed.animationIntensity === 'off' || parsed.animationIntensity === 'gentle'
        ? parsed.animationIntensity
        : 'subtle';
    const seasonalThemeEnabled =
      typeof parsed.seasonalThemeEnabled === 'boolean'
        ? parsed.seasonalThemeEnabled
        : true;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      theme: normalizedTheme,
      seasonalThemeEnabled,
      animationIntensity,
      reducedMotion: Boolean(parsed.reducedMotion),
      favoriteTemplateIds: Array.isArray(parsed.favoriteTemplateIds)
        ? parsed.favoriteTemplateIds.map(String)
        : [],
      recentTemplateIds: Array.isArray(parsed.recentTemplateIds)
        ? parsed.recentTemplateIds.map(String)
        : [],
      winterModeEnabled: seasonalThemeEnabled && getSeasonForDate() === 'winter',
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function loadSavedProjects(): StudioProject[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StudioProject[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadOnboardingCompleted(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY_ONBOARDING) === 'completed';
  } catch {
    return false;
  }
}

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function deriveTitle(prompt: string): string {
  const cleaned = prompt.trim().replace(/\s+/g, ' ');
  return cleaned.length > 44 ? `${cleaned.slice(0, 44)}…` : cleaned || 'Untitled Chat';
}

function mapPhaseToTaskStatus(snapshot: AgentSnapshotResponse): TaskStatus {
  if (snapshot.error || snapshot.status === 'failed') return 'error';
  if (snapshot.phase === 'waiting_for_input' || snapshot.pendingInputs.length > 0) {
    return 'waiting_for_input';
  }
  if (snapshot.phase === 'queued' || snapshot.status === 'queued') return 'queued';
  if (snapshot.phase === 'running' || snapshot.status === 'in_progress') {
    return 'generating';
  }
  if (snapshot.status === 'completed') return 'completed';
  return 'idle';
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const {
    authUser,
    authLoading,
    isGuest,
    continueAsGuest: firebaseContinueAsGuest,
    updateDisplayName: firebaseUpdateDisplayName,
    signOut: firebaseSignOut,
  } = useAuth();

  const [activeView, setActiveView] = useState<StudioView>('chat');
  const [leftSidebarOpen, setLeftSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const [authOpen, setAuthOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'signin' | 'register' | 'forgot'>('signin');

  const [user, setUser] = useState<StudioUser | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig>({
    firebaseConfigured: isFirebaseConfigured,
    projectId: firebaseConfigStatus.projectId,
    authDomain: firebaseConfigStatus.authDomain,
    missingEnvVars: firebaseConfigStatus.missingEnvVars,
    configError: firebaseConfigStatus.error,
    dbProvider: 'firestore',
    dbPersistentCloud: false,
  });
  const [hasEnteredWorkspace, setHasEnteredWorkspace] = useState<boolean>(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(loadOnboardingCompleted);
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(false);
  const [conversationsCursor, setConversationsCursor] = useState<string | null>(null);
  const [conversationsHasMore, setConversationsHasMore] = useState<boolean>(false);
  const syncTimerRef = useRef<number | null>(null);
  const hydratedUidRef = useRef<string | null>(null);

  const [preferences, setPreferences] = useState<UserPreferences>(loadSavedPreferences);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );
  const detectedSeason = useMemo<SeasonId>(() => getSeasonForDate(), []);
  const winterSeasonAvailable = useMemo(() => isWinterSeason(), []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [conversations, setConversations] = useState<Conversation[]>(loadSavedConversations);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [projects, setProjects] = useState<StudioProject[]>(loadSavedProjects);

  const [composerInput, setComposerInput] = useState<string>('');
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [editSourceImage, setEditSourceImage] = useState<MediaResult | null>(null);
  const [generationMode, setGenerationMode] = useState<GenerationMode>('standard');
  const [selectedModel, setSelectedModel] = useState<string>(
    () => loadSavedPreferences().defaultModel
  );
  const [settings, setSettings] = useState<GenerationSettings>(() => {
    const prefs = loadSavedPreferences();
    return {
      aspectRatio: prefs.defaultAspectRatio,
      quality: prefs.defaultQuality,
      outputFormat: 'png',
      resolution: prefs.defaultResolution,
      thinkingLevel: 'medium',
      enableWebSearch: false,
      durationSeconds: 5,
    };
  });

  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState<boolean>(false);

  const [taskStatus, setTaskStatus] = useState<TaskStatus>('idle');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [activities, setActivities] = useState<AgentActivityItem[]>([]);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    tone: 'info' | 'success' | 'error';
  } | null>(null);

  const [backendHealth, setBackendHealth] = useState<BackendHealth>({
    connected: false,
    phase: 1,
    agentSdkIntegrated: true,
    falKeyConfigured: false,
    authorizedModelsCount: 6,
    reasoningConfigured: false,
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeResponseIdRef = useRef<string | null>(null);
  const activeModelRequestIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
      setToastMessage({ text, tone });
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToastMessage(null);
      }, 3200);
    },
    []
  );

  const resolvedTheme: 'dark' | 'light' =
    preferences.theme === 'system'
      ? systemPrefersDark
        ? 'dark'
        : 'light'
      : preferences.theme === 'light'
        ? 'light'
        : 'dark';

  const seasonalThemeEnabled = preferences.seasonalThemeEnabled;
  void seasonalThemeEnabled;
  const winterModeActive =
    resolvedTheme === 'dark' &&
    preferences.winterModeEnabled &&
    !preferences.reducedMotion;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.remove('dark', 'light', 'winter');
    root.classList.add(resolvedTheme);
    root.removeAttribute('data-season');
    root.setAttribute('data-reduced-motion', String(preferences.reducedMotion));
    document.title = 'StudioPilot — Imagine. Create. Refine.';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        resolvedTheme === 'light' ? '#f5f7fb' : '#080d14'
      );
    }
  }, [resolvedTheme, preferences.reducedMotion]);

  // Persist preferences
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_PREFERENCES, JSON.stringify(preferences));
    } catch {
      // Ignore storage errors
    }
  }, [preferences]);

  // Persist projects
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects));
    } catch {
      // Ignore storage errors
    }
  }, [projects]);

  // Persist conversations
  useEffect(() => {
    try {
      const serializable = conversations.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) => ({
            ...a,
            previewUrl: a.previewUrl.startsWith('blob:') ? '' : a.previewUrl,
          })),
        })),
      }));
      window.localStorage.setItem(
        STORAGE_KEY_CONVERSATIONS,
        JSON.stringify(serializable.slice(0, 30))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [conversations]);

  const pushActivity = useCallback(
    (label: string, detail: string, status: AgentActivityItem['status']) => {
      setActivities((prev) => [
        {
          id: createId('act'),
          label,
          detail,
          status,
          timestamp: new Date().toISOString(),
        },
        ...prev.slice(0, 24),
      ]);
    },
    []
  );

  const refreshBackendHealth = useCallback(async () => {
    const health = await apiClient.checkHealth();
    setBackendHealth(health);
  }, []);

  useEffect(() => {
    void refreshBackendHealth();
    void (async () => {
      const health = await apiClient.checkHealth();
      setAuthConfig({
        firebaseConfigured: isFirebaseConfigured,
        projectId: firebaseConfigStatus.projectId,
        authDomain: firebaseConfigStatus.authDomain,
        missingEnvVars: firebaseConfigStatus.missingEnvVars,
        configError: firebaseConfigStatus.error,
        dbProvider: 'firestore',
        dbPersistentCloud: Boolean(health.dbPersistentCloud),
      });
    })();
  }, [refreshBackendHealth]);

  // Synchronize AuthContext session with Studio workspace & hydrate Firestore data
  useEffect(() => {
    if (authLoading) return;

    if (!authUser) {
      hydratedUidRef.current = null;
      setUser(null);
      setHasEnteredWorkspace(false);
      return;
    }

    setUser(authUser);
    setHasEnteredWorkspace(true);

    // Avoid redundant Firestore reads on token refresh for the same UID
    if (hydratedUidRef.current === authUser.uid) return;
    hydratedUidRef.current = authUser.uid;

    void (async () => {
      const [serverProfile, remote] = await Promise.all([
        apiClient.getServerAuthProfile(),
        apiClient.fetchWorkspaceSync(),
      ]);

      if (serverProfile.ok && serverProfile.user) {
        setUser(serverProfile.user);
        setAuthConfig((prev) => ({
          ...prev,
          dbProvider: 'firestore',
          dbPersistentCloud: serverProfile.dbPersistentCloud,
        }));
        if (serverProfile.user.onboardingCompleted) {
          setOnboardingCompleted(true);
          setOnboardingOpen(false);
        }
      }

      if (remote) {
        setConversations(remote.conversations);
        setConversationsCursor(remote.conversationsPage?.nextCursor ?? null);
        setConversationsHasMore(Boolean(remote.conversationsPage?.hasMore));
        setProjects(remote.projects);
        if (remote.preferences) {
          setPreferences((prev) => {
            const rp = remote.preferences!;
            return {
              ...prev,
              ...rp,
              theme:
                rp.theme === 'light' || rp.theme === 'system' || rp.theme === 'dark'
                  ? rp.theme
                  : prev.theme,
              seasonalThemeEnabled:
                typeof rp.seasonalThemeEnabled === 'boolean'
                  ? rp.seasonalThemeEnabled
                  : prev.seasonalThemeEnabled,
              favoriteTemplateIds: Array.isArray(rp.favoriteTemplateIds)
                ? rp.favoriteTemplateIds
                : prev.favoriteTemplateIds,
              recentTemplateIds: Array.isArray(rp.recentTemplateIds)
                ? rp.recentTemplateIds
                : prev.recentTemplateIds,
            };
          });
        }
        setAuthConfig((prev) => ({
          ...prev,
          dbProvider: 'firestore',
          dbPersistentCloud: remote.dbPersistentCloud,
        }));
      }
    })();
  }, [authUser, authLoading]);

  // Debounced Cloud Firestore sync whenever an authenticated (or anonymous guest) user modifies workspace data
  useEffect(() => {
    if (!user || hydratedUidRef.current !== user.uid) return;
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void apiClient.pushWorkspaceSync({
        conversations,
        projects,
        preferences,
      });
    }, 900);
    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [user, conversations, projects, preferences]);

  const loadMoreConversations = useCallback(async () => {
    if (!user || !conversationsHasMore || !conversationsCursor) return;
    const more = await apiClient.fetchMoreConversations(conversationsCursor, 20);
    if (!more) return;
    setConversations((prev) => {
      const seen = new Set(prev.map((c) => c.id));
      const appended = more.conversations.filter((c) => !seen.has(c.id));
      return [...prev, ...appended];
    });
    setConversationsCursor(more.nextCursor);
    setConversationsHasMore(more.hasMore);
  }, [user, conversationsHasMore, conversationsCursor]);

  const openAuth = useCallback((tab: 'signin' | 'register' | 'forgot' = 'signin') => {
    setAuthInitialTab(tab);
    setAuthOpen(true);
  }, []);

  const enterAsGuest = useCallback(async () => {
    const guestUser = await firebaseContinueAsGuest();
    setUser(guestUser);
    setHasEnteredWorkspace(true);
    try {
      window.localStorage.setItem(STORAGE_KEY_ENTERED, '1');
    } catch {
      // Ignore storage errors
    }
    if (!onboardingCompleted) {
      setOnboardingOpen(true);
    }
    showToast('Entered Guest Mode. Upgrade to Google anytime to keep your data across devices.', 'info');
  }, [firebaseContinueAsGuest, onboardingCompleted, showToast]);

  const completeAuthSignIn = useCallback(
    async (payload: { user: StudioUser; upgradedFromGuest?: boolean }) => {
      setUser(payload.user);
      setHasEnteredWorkspace(true);
      setAuthOpen(false);
      try {
        window.localStorage.setItem(STORAGE_KEY_ENTERED, '1');
      } catch {
        // Ignore storage errors
      }

      if (!payload.upgradedFromGuest) {
        hydratedUidRef.current = payload.user.uid;
      }

      const [serverProfile, remote] = await Promise.all([
        apiClient.getServerAuthProfile(),
        payload.upgradedFromGuest
          ? Promise.resolve(null)
          : apiClient.fetchWorkspaceSync(),
      ]);

      const resolvedUser =
        serverProfile.ok && serverProfile.user ? serverProfile.user : payload.user;
      setUser(resolvedUser);

      if (payload.upgradedFromGuest) {
        // Immediately sync any in-memory guest work under the SAME linked Firebase UID
        void apiClient.pushWorkspaceSync({ conversations, projects, preferences });
        showToast('Guest account upgraded to Google! All your data is preserved.', 'success');
        return;
      }

      if (remote) {
        setAuthConfig((prev) => ({
          ...prev,
          dbProvider: 'firestore',
          dbPersistentCloud: remote.dbPersistentCloud,
        }));
        setConversations(remote.conversations);
        setConversationsCursor(remote.conversationsPage?.nextCursor ?? null);
        setConversationsHasMore(Boolean(remote.conversationsPage?.hasMore));
        setProjects(remote.projects);
        if (remote.preferences) {
          setPreferences((prev) => {
            const rp = remote.preferences!;
            return {
              ...prev,
              ...rp,
              theme:
                rp.theme === 'light' || rp.theme === 'system' || rp.theme === 'dark'
                  ? rp.theme
                  : prev.theme,
              seasonalThemeEnabled:
                typeof rp.seasonalThemeEnabled === 'boolean'
                  ? rp.seasonalThemeEnabled
                  : prev.seasonalThemeEnabled,
              favoriteTemplateIds: Array.isArray(rp.favoriteTemplateIds)
                ? rp.favoriteTemplateIds
                : prev.favoriteTemplateIds,
              recentTemplateIds: Array.isArray(rp.recentTemplateIds)
                ? rp.recentTemplateIds
                : prev.recentTemplateIds,
            };
          });
        }
      }

      if (resolvedUser.onboardingCompleted) {
        setOnboardingCompleted(true);
        setOnboardingOpen(false);
      } else {
        setOnboardingCompleted(false);
        setOnboardingOpen(true);
      }
      showToast(`Signed in as ${resolvedUser.name}.`, 'success');
    },
    [conversations, projects, preferences, showToast]
  );

  const updateProfileName = useCallback(
    async (name: string) => {
      const trimmed = name.trim();
      if (!trimmed || !user) return;
      try {
        const updatedFirebase = await firebaseUpdateDisplayName(trimmed);
        const serverUpdated = await apiClient.updateServerProfile({
          name: trimmed,
          displayName: trimmed,
        });
        setUser(serverUpdated ?? updatedFirebase);
        showToast('Profile name updated.', 'success');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Could not update profile name.',
          'error'
        );
      }
    },
    [user, firebaseUpdateDisplayName, showToast]
  );

  const signOut = useCallback(async () => {
    if (user) {
      hydratedUidRef.current = null;
      await firebaseSignOut();
      setUser(null);
      setConversations([]);
      setProjects([]);
      setConversationsCursor(null);
      setConversationsHasMore(false);
      setActiveConversationId(null);
      setHasEnteredWorkspace(false);
      try {
        window.localStorage.removeItem(STORAGE_KEY_ENTERED);
        window.localStorage.removeItem(STORAGE_KEY_CONVERSATIONS);
        window.localStorage.removeItem(STORAGE_KEY_PROJECTS);
      } catch {
        // Ignore
      }
      showToast('Signed out.', 'info');
    } else {
      openAuth('signin');
    }
  }, [user, firebaseSignOut, openAuth, showToast]);

  const completeOnboarding = useCallback(() => {
    setOnboardingOpen(false);
    setOnboardingCompleted(true);
    try {
      window.localStorage.setItem(STORAGE_KEY_ONBOARDING, 'completed');
    } catch {
      // Ignore storage errors
    }
    if (user) {
      void apiClient.updateServerProfile({ onboardingCompleted: true });
    }
  }, [user]);

  const reopenOnboarding = useCallback(() => {
    setOnboardingOpen(true);
  }, []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const setTheme = useCallback((theme: ThemePreference) => {
    setPreferences((prev) => ({
      ...prev,
      theme,
      winterModeEnabled: theme === 'light' ? false : prev.winterModeEnabled,
    }));
  }, []);

  const setSeasonalThemeEnabled = useCallback((enabled: boolean) => {
    setPreferences((prev) => ({
      ...prev,
      seasonalThemeEnabled: enabled,
      winterModeEnabled: enabled && detectedSeason === 'winter',
    }));
  }, [detectedSeason]);

  const toggleSeasonalTheme = useCallback(() => {
    setPreferences((prev) => {
      const next = !prev.seasonalThemeEnabled;
      return {
        ...prev,
        seasonalThemeEnabled: next,
        winterModeEnabled: next && detectedSeason === 'winter',
      };
    });
  }, [detectedSeason]);

  const setAnimationIntensity = useCallback((animationIntensity: AnimationIntensity) => {
    setPreferences((prev) => ({ ...prev, animationIntensity }));
  }, []);

  const setReducedMotion = useCallback((reducedMotion: boolean) => {
    setPreferences((prev) => ({ ...prev, reducedMotion }));
  }, []);

  const setWinterMode = useCallback(
    (enabled: boolean) => {
      setPreferences((prev) => ({
        ...prev,
        seasonalThemeEnabled: enabled,
        winterModeEnabled: enabled,
      }));
    },
    []
  );

  const toggleFavoriteTemplate = useCallback(
    (templateId: string) => {
      setPreferences((prev) => {
        const exists = prev.favoriteTemplateIds.includes(templateId);
        const next = exists
          ? prev.favoriteTemplateIds.filter((id) => id !== templateId)
          : [templateId, ...prev.favoriteTemplateIds];
        return { ...prev, favoriteTemplateIds: next };
      });
    },
    []
  );

  const markTemplateUsed = useCallback((templateId: string) => {
    setPreferences((prev) => ({
      ...prev,
      recentTemplateIds: [
        templateId,
        ...prev.recentTemplateIds.filter((id) => id !== templateId),
      ].slice(0, 20),
    }));
  }, []);

  const saveCurrentAsDefaults = useCallback(() => {
    const modelToSave = (
      MODEL_OPTIONS.some((m) => m.id === selectedModel) ? selectedModel : 'auto'
    ) as UserPreferences['defaultModel'];
    setPreferences((prev) => ({
      ...prev,
      defaultModel: modelToSave,
      defaultAspectRatio: settings.aspectRatio,
      defaultQuality: settings.quality,
      defaultResolution: settings.resolution,
    }));
    showToast('Saved current preferences as your default.', 'success');
  }, [selectedModel, settings.aspectRatio, settings.quality, settings.resolution, showToast]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  // Newest-first ordering across all conversations and messages
  const allCreations = useMemo(() => {
    const results: MediaResult[] = [];
    for (const conv of conversations) {
      for (const msg of conv.messages) {
        if (msg.mediaResults) {
          results.push(...msg.mediaResults);
        }
      }
    }
    return results.sort((a, b) => {
      const timeA = Date.parse(a.createdAt) || 0;
      const timeB = Date.parse(b.createdAt) || 0;
      return timeB - timeA;
    });
  }, [conversations]);

  const lastOutput = allCreations[0] ?? null;

  const createNewConversation = useCallback(() => {
    setActiveConversationId(null);
    setEditSourceImage(null);
    setActiveView('chat');
    setTaskStatus('idle');
    if (!preferences.rememberLastUsed) {
      setSelectedModel(preferences.defaultModel);
      setSettings((prev) => ({
        ...prev,
        aspectRatio: preferences.defaultAspectRatio,
        quality: preferences.defaultQuality,
        resolution: preferences.defaultResolution,
      }));
    }
  }, [preferences]);

  const selectConversation = useCallback((id: string) => {
    setActiveConversationId(id);
    setActiveView('chat');
  }, []);

  const renameConversation = useCallback((id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, title: trimmed, updatedAt: new Date().toISOString() } : c
      )
    );
  }, []);

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
      }
    },
    [activeConversationId]
  );

  const clearActiveConversation = useCallback(() => {
    if (!activeConversationId) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversationId
          ? {
              ...c,
              falConversationId: undefined,
              messages: [],
              updatedAt: new Date().toISOString(),
            }
          : c
      )
    );
    setEditSourceImage(null);
    setTaskStatus('idle');
  }, [activeConversationId]);

  const clearAllConversations = useCallback(() => {
    setConversations([]);
    setActiveConversationId(null);
    setEditSourceImage(null);
    setTaskStatus('idle');
    showToast('Conversation history cleared.', 'info');
  }, [showToast]);

  // Projects CRUD
  const createProject = useCallback((name: string, description = ''): StudioProject => {
    const now = new Date().toISOString();
    const project: StudioProject = {
      id: createId('proj'),
      name: name.trim() || 'Untitled Project',
      description: description.trim(),
      itemIds: [],
      createdAt: now,
      updatedAt: now,
    };
    setProjects((prev) => [project, ...prev]);
    showToast(`Created project "${project.name}".`, 'success');
    return project;
  }, [showToast]);

  const renameProject = useCallback((id: string, name: string, description?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setProjects((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              name: trimmed,
              description: description !== undefined ? description.trim() : p.description,
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
  }, []);

  const deleteProject = useCallback((id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    showToast('Project deleted.', 'info');
  }, [showToast]);

  const addCreationToProject = useCallback(
    (projectId: string, creationId: string) => {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId && !p.itemIds.includes(creationId)
            ? {
                ...p,
                itemIds: [creationId, ...p.itemIds],
                updatedAt: new Date().toISOString(),
              }
            : p
        )
      );
      showToast('Added to project.', 'success');
    },
    [showToast]
  );

  const removeCreationFromProject = useCallback((projectId: string, creationId: string) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              itemIds: p.itemIds.filter((itemId) => itemId !== creationId),
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
  }, []);

  const startEditingImage = useCallback(
    (result: MediaResult) => {
      if (!result.url || result.type !== 'image') return;
      setEditSourceImage(result);
      setActiveView('chat');
      setGenerationMode('standard');

      const currentOpt = MODEL_OPTIONS.find((m) => m.id === selectedModel);
      if (currentOpt && currentOpt.category === 'text-to-image') {
        setSelectedModel('auto');
      }
      showToast(`Ready to edit "${result.title}".`, 'info');
    },
    [selectedModel, showToast]
  );

  const useAsReferenceImage = useCallback(
    (result: MediaResult) => {
      if (!result.url || result.type !== 'image') return;
      setEditSourceImage(result);
      setActiveView('chat');
      setGenerationMode('standard');

      const currentOpt = MODEL_OPTIONS.find((m) => m.id === selectedModel);
      if (currentOpt && currentOpt.category === 'text-to-image') {
        setSelectedModel('auto');
      }
      showToast(`Added "${result.title}" as reference image.`, 'success');
    },
    [selectedModel, showToast]
  );

  const clearEditSourceImage = useCallback(() => {
    setEditSourceImage(null);
  }, []);

  const addAttachments = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      const validFiles = incoming.filter((f) => SUPPORTED_IMAGE_MIMES.has(f.type));
      const rejectedCount = incoming.length - validFiles.length;

      if (rejectedCount > 0) {
        showToast('Only JPEG, PNG, WEBP, and GIF images are supported.', 'error');
      }

      if (validFiles.length === 0) return;

      const staged: Array<{ local: Attachment; file: File }> = validFiles.map((file) => ({
        file,
        local: {
          id: createId('att'),
          name: file.name,
          type: 'image',
          mimeType: file.type,
          sizeBytes: file.size,
          previewUrl: URL.createObjectURL(file),
          uploadStatus: 'uploading',
        },
      }));

      setPendingAttachments((prev) => [...prev, ...staged.map((s) => s.local)]);

      const uploadRes = await apiClient.uploadFiles(staged.map((s) => s.file));

      if (!uploadRes.ok) {
        const stagedIds = new Set(staged.map((s) => s.local.id));
        setPendingAttachments((prev) =>
          prev.map((att) =>
            stagedIds.has(att.id)
              ? { ...att, uploadStatus: 'error', uploadError: uploadRes.message }
              : att
          )
        );
        showToast(uploadRes.message, 'error');
        return;
      }

      setPendingAttachments((prev) =>
        prev.map((att) => {
          const idx = staged.findIndex((s) => s.local.id === att.id);
          if (idx === -1) return att;
          const remote = uploadRes.attachments[idx];
          return remote
            ? {
                ...att,
                uploadedId: remote.id,
                falUrl: remote.falUrl,
                uploadStatus: 'uploaded',
              }
            : { ...att, uploadStatus: 'error', uploadError: 'Missing server record' };
        })
      );
      showToast('Reference image attached.', 'success');
    },
    [showToast]
  );

  const removeAttachment = useCallback((id: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((a) => a.id !== id);
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<GenerationSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const applyPromptTemplate = useCallback(
    (
      prompt: string,
      modelId?: string,
      aspectRatio?: GenerationSettings['aspectRatio'],
      openNewChat = false
    ) => {
      if (openNewChat) {
        setActiveConversationId(null);
        setEditSourceImage(null);
        setTaskStatus('idle');
      }
      setActiveView('chat');
      setComposerInput(prompt);
      if (modelId) {
        setSelectedModel(modelId);
        setGenerationMode('standard');
      }
      if (aspectRatio) {
        setSettings((prev) => ({ ...prev, aspectRatio }));
      }
    },
    []
  );

  const enhanceComposerPrompt = useCallback(async () => {
    const raw = composerInput.trim();
    if (!raw || isEnhancingPrompt || isSending) return;
    setIsEnhancingPrompt(true);
    try {
      const activeConv = conversations.find((c) => c.id === activeConversationId);
      let lastGenerated: MediaResult | null = null;
      if (activeConv) {
        for (let i = activeConv.messages.length - 1; i >= 0; i--) {
          const found = activeConv.messages[i].mediaResults?.find(
            (m) => m.type === 'image' && m.status === 'completed' && m.url
          );
          if (found) {
            lastGenerated = found;
            break;
          }
        }
      }
      const plan = await apiClient.planAssistantTurn({
        message: raw,
        history: (activeConv?.messages ?? []).slice(-6).map((m) => ({
          role: m.role,
          content: m.content,
          hasImage: Boolean(m.mediaResults?.some((r) => r.status === 'completed' && r.url)),
          promptUsed: m.mediaResults?.[0]?.prompt,
        })),
        hasAttachments: pendingAttachments.length > 0,
        hasEditSource: Boolean(editSourceImage?.url),
        lastGeneratedPrompt: lastGenerated?.prompt ?? null,
        lastGeneratedImageUrl: lastGenerated?.url ?? null,
        clientDateIso: new Date().toISOString(),
        season: detectedSeason,
      });

      if (plan?.enhancedPrompt) {
        setComposerInput(plan.enhancedPrompt);
        if (
          plan.suggestedAspectRatio &&
          settings.aspectRatio === 'auto' &&
          ['1:1', '4:5', '3:4', '4:3', '3:2', '2:3', '16:9', '9:16', '21:9'].includes(
            plan.suggestedAspectRatio
          )
        ) {
          setSettings((prev) => ({
            ...prev,
            aspectRatio: plan.suggestedAspectRatio as GenerationSettings['aspectRatio'],
          }));
        }
        showToast('Prompt enhanced from your idea.', 'success');
      } else {
        showToast('Could not enhance prompt right now. Try generating directly.', 'info');
      }
    } finally {
      setIsEnhancingPrompt(false);
    }
  }, [
    activeConversationId,
    composerInput,
    conversations,
    detectedSeason,
    editSourceImage?.url,
    isEnhancingPrompt,
    isSending,
    pendingAttachments.length,
    settings.aspectRatio,
    showToast,
  ]);

  const applySnapshotToMessage = useCallback(
    (convId: string, assistantMsgId: string, snapshot: AgentSnapshotResponse) => {
      activeResponseIdRef.current = snapshot.responseId;
      setTaskStatus(mapPhaseToTaskStatus(snapshot));

      if (snapshot.activities.length > 0) {
        setActivities((prev) => {
          const existingIds = new Set(snapshot.activities.map((a) => a.id));
          const retained = prev.filter((a) => !existingIds.has(a.id));
          return [...snapshot.activities.slice().reverse(), ...retained].slice(0, 25);
        });
      }

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            falConversationId: snapshot.falConversationId || c.falConversationId,
            updatedAt: new Date().toISOString(),
            messages: c.messages.map((m) => {
              if (m.id !== assistantMsgId) return m;
              const isDone =
                snapshot.phase === 'finished' ||
                snapshot.phase === 'waiting_for_input' ||
                snapshot.status === 'completed' ||
                snapshot.status === 'failed';
              return {
                ...m,
                responseId: snapshot.responseId,
                content:
                  snapshot.error?.message ||
                  snapshot.outputText ||
                  (isDone ? 'Your image is ready.' : 'Preparing your creation...'),
                status: snapshot.error
                  ? 'error'
                  : isDone
                    ? 'done'
                    : 'sending',
                mediaResults:
                  snapshot.artifacts.length > 0 ? snapshot.artifacts : m.mediaResults,
                pendingInputs: snapshot.pendingInputs,
              };
            }),
          };
        })
      );
    },
    []
  );

  const applyStandardSnapshotToMessage = useCallback(
    (
      convId: string,
      assistantMsgId: string,
      snapshot: StandardModelSnapshotResponse,
      plannedReply?: string
    ) => {
      activeModelRequestIdRef.current = snapshot.requestId;
      setTaskStatus(
        snapshot.error || snapshot.status === 'failed'
          ? 'error'
          : snapshot.status === 'queued'
            ? 'queued'
            : snapshot.status === 'in_progress'
              ? 'generating'
              : 'completed'
      );

      if (snapshot.activities.length > 0) {
        setActivities((prev) => {
          const existingIds = new Set(snapshot.activities.map((a) => a.id));
          const retained = prev.filter((a) => !existingIds.has(a.id));
          return [...snapshot.activities, ...retained].slice(0, 25);
        });
      }

      const friendlyModel = getFriendlyModelName(snapshot.modelUsed);
      const isDone =
        snapshot.status === 'completed' || snapshot.status === 'failed';

      const displayContent = snapshot.error?.message
        ? snapshot.error.message
        : snapshot.status === 'queued'
          ? plannedReply || 'Creating your image...'
          : snapshot.status === 'in_progress'
            ? plannedReply || `Working with ${friendlyModel}...`
            : snapshot.artifacts.length > 0
              ? plannedReply
                ? `${plannedReply}\n\n_(${friendlyModel})_`
                : `Created with ${friendlyModel}.`
              : snapshot.outputText || 'No image was returned.';

      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            updatedAt: new Date().toISOString(),
            messages: c.messages.map((m) => {
              if (m.id !== assistantMsgId) return m;
              return {
                ...m,
                mode: 'standard',
                modelUsed: snapshot.modelUsed ?? m.modelUsed,
                selectionReason: snapshot.selectionReason ?? m.selectionReason,
                warnings: snapshot.warnings ?? m.warnings,
                content: displayContent,
                status: snapshot.error
                  ? 'error'
                  : isDone
                    ? 'done'
                    : 'sending',
                mediaResults:
                  snapshot.artifacts.length > 0 ? snapshot.artifacts : m.mediaResults,
              };
            }),
          };
        })
      );
    },
    []
  );

  const cancelActiveRequest = useCallback(async () => {
    abortControllerRef.current?.abort();
    const responseId = activeResponseIdRef.current;
    const modelRequestId = activeModelRequestIdRef.current;
    if (responseId) {
      await apiClient.cancelAgentResponse(responseId);
    } else if (modelRequestId && !modelRequestId.startsWith('std_')) {
      await apiClient.cancelStandardRequest(modelRequestId);
    }
    setIsSending(false);
    setTaskStatus('idle');
    showToast('Generation stopped.', 'info');
  }, [showToast]);

  const sendMessage = useCallback(
    async (overridePrompt?: string) => {
      const text = (overridePrompt ?? composerInput).trim();
      const hasUploading = pendingAttachments.some(
        (a) => a.uploadStatus === 'uploading'
      );
      const hasUploadError = pendingAttachments.some(
        (a) => a.uploadStatus === 'error'
      );

      if ((!text && pendingAttachments.length === 0 && !editSourceImage) || isSending || hasUploading) {
        return;
      }

      if (hasUploadError) {
        showToast('Remove or retry the failed image before generating.', 'error');
        return;
      }

      const attachmentsSnapshot = [...pendingAttachments];
      const attachmentIds = attachmentsSnapshot
        .map((a) => a.uploadedId)
        .filter((id): id is string => Boolean(id));
      const uploadedFalUrls = attachmentsSnapshot
        .map((a) => a.falUrl)
        .filter((url): url is string => Boolean(url));
      const editSourceSnapshot = editSourceImage;
      let sourceImageUrls = [
        ...(editSourceSnapshot?.url ? [editSourceSnapshot.url] : []),
        ...uploadedFalUrls,
      ];

      const now = new Date().toISOString();
      const targetConvId = activeConversationId ?? createId('conv');
      const existingConv = conversations.find((c) => c.id === targetConvId);
      const existingFalConvId = existingConv?.falConversationId;

      // Gather previous image context from this conversation for intelligent follow-ups
      let lastGeneratedImage: MediaResult | null = null;
      if (existingConv) {
        for (let i = existingConv.messages.length - 1; i >= 0; i--) {
          const media = existingConv.messages[i].mediaResults;
          const found = media?.find((m) => m.type === 'image' && m.status === 'completed' && m.url);
          if (found) {
            lastGeneratedImage = found;
            break;
          }
        }
      }

      const userMessage: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: text || 'Edit the attached image.',
        timestamp: now,
        attachments: attachmentsSnapshot.length > 0 ? attachmentsSnapshot : undefined,
        editSourceUrl: editSourceSnapshot?.url,
      };

      const assistantMsgId = createId('msg');
      const placeholderAssistant: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        mode: generationMode,
        content: 'Understanding your request...',
        timestamp: now,
        status: 'sending',
        originalPrompt: userMessage.content,
      };

      setConversations((prev) => {
        const exists = prev.some((c) => c.id === targetConvId);
        if (exists) {
          return prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  updatedAt: now,
                  messages: [...c.messages, userMessage, placeholderAssistant],
                }
              : c
          );
        }
        return [
          {
            id: targetConvId,
            title: deriveTitle(userMessage.content),
            updatedAt: now,
            messages: [userMessage, placeholderAssistant],
          },
          ...prev,
        ];
      });

      if (!activeConversationId) {
        setActiveConversationId(targetConvId);
      }

      if (!overridePrompt) {
        setComposerInput('');
      }
      setIsSending(true);
      setTaskStatus('queued');
      activeResponseIdRef.current = null;
      activeModelRequestIdRef.current = null;
      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Step 1: Bulletproof local conversational guard (NEVER generates random images for greetings/test/chat)
      const localGuard = evaluateLocalAssistantGuard({
        message: userMessage.content,
        hasAttachments: uploadedFalUrls.length > 0,
        hasEditSource: Boolean(editSourceSnapshot?.url),
        hasPreviousImage: Boolean(lastGeneratedImage?.url),
        season: detectedSeason,
      });

      if (localGuard && !localGuard.shouldGenerateImage) {
        setIsSending(false);
        abortControllerRef.current = null;
        setTaskStatus('completed');
        setConversations((prev) =>
          prev.map((c) =>
            c.id !== targetConvId
              ? c
              : {
                  ...c,
                  updatedAt: new Date().toISOString(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          intent: localGuard.intent,
                          content: localGuard.assistantReply,
                          suggestedTemplates: localGuard.suggestedTemplateKeywords,
                          status: 'done',
                        }
                      : m
                  ),
                }
          )
        );
        return;
      }

      // Step 2: Run server AI Creative Assistant intent classification & prompt planning
      let plannedPrompt = userMessage.content;
      let plannedReply: string | undefined;
      let effectiveSettings = settings;
      let effectiveModel = selectedModel;

      // Auto-switch away from Edit-only models if there are no reference/edit images
      if (effectiveModel !== 'auto' && sourceImageUrls.length === 0 && !localGuard?.shouldEditImage) {
        const chosenSpec = MODEL_OPTIONS.find((m) => m.id === effectiveModel);
        if (chosenSpec && chosenSpec.category === 'image-edit') {
          effectiveModel = 'auto';
        }
      }

      const historyForPlanner = (existingConv?.messages ?? []).slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
        hasImage: Boolean(m.mediaResults?.some((r) => r.status === 'completed' && r.url)),
        promptUsed: m.plannedPrompt ?? m.mediaResults?.[0]?.prompt,
      }));

      if (generationMode === 'standard') {
        const plan = await apiClient.planAssistantTurn({
          message: userMessage.content,
          history: historyForPlanner,
          hasAttachments: uploadedFalUrls.length > 0,
          hasEditSource: Boolean(editSourceSnapshot?.url),
          lastGeneratedPrompt: lastGeneratedImage?.prompt ?? null,
          lastGeneratedImageUrl: lastGeneratedImage?.url ?? null,
          clientDateIso: new Date().toISOString(),
          season: detectedSeason,
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          setIsSending(false);
          setTaskStatus('idle');
          return;
        }

        if (plan) {
          // Non-generation intents: reply conversationally WITHOUT burning fal.ai credits!
          if (!plan.shouldGenerateImage) {
            setIsSending(false);
            abortControllerRef.current = null;
            setTaskStatus('completed');
            setConversations((prev) =>
              prev.map((c) =>
                c.id !== targetConvId
                  ? c
                  : {
                      ...c,
                      updatedAt: new Date().toISOString(),
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? {
                              ...m,
                              intent: plan.intent,
                              content: plan.assistantReply,
                              plannedPrompt: plan.enhancedPrompt ?? undefined,
                              suggestedTemplates: plan.suggestedTemplateKeywords,
                              status: 'done',
                            }
                          : m
                      ),
                    }
              )
            );
            return;
          }

          if (plan.enhancedPrompt) {
            plannedPrompt = plan.enhancedPrompt;
          }
          if (plan.assistantReply) {
            plannedReply = plan.assistantReply;
          }

          // Carry forward previous image on edit/follow-up/variation when user didn't attach one explicitly
          if (
            plan.shouldEditImage &&
            sourceImageUrls.length === 0 &&
            lastGeneratedImage?.url
          ) {
            sourceImageUrls = [lastGeneratedImage.url];
            if (effectiveModel !== 'auto') {
              const chosenSpec = MODEL_OPTIONS.find((m) => m.id === effectiveModel);
              if (chosenSpec && chosenSpec.category === 'text-to-image') {
                effectiveModel = 'auto';
              }
            }
          }

          const validAspect = plan.suggestedAspectRatio;
          if (
            validAspect &&
            settings.aspectRatio === 'auto' &&
            ['1:1', '4:5', '3:4', '4:3', '3:2', '2:3', '16:9', '9:16', '21:9'].includes(
              validAspect
            )
          ) {
            effectiveSettings = {
              ...settings,
              aspectRatio: validAspect as GenerationSettings['aspectRatio'],
            };
          }

          // Update assistant placeholder with intent & honest generating status
          setConversations((prev) =>
            prev.map((c) =>
              c.id !== targetConvId
                ? c
                : {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            intent: plan.intent,
                            plannedPrompt:
                              plan.enhancedPrompt &&
                              plan.enhancedPrompt.trim() !== userMessage.content.trim()
                                ? plan.enhancedPrompt
                                : undefined,
                            content: plan.shouldEditImage
                              ? 'Refining your image...'
                              : 'Preparing your creation...',
                          }
                        : m
                    ),
                  }
            )
          );
        }
      }

      if (generationMode === 'standard') {
        const result = await apiClient.streamStandardImage(
          {
            conversationId: targetConvId,
            prompt: plannedPrompt,
            model: effectiveModel,
            autoMode: effectiveModel === 'auto',
            settings: effectiveSettings,
            attachmentIds,
            sourceImageUrls,
          },
          {
            signal: controller.signal,
            onSnapshot: (snapshot) => {
              const beforeUrl = sourceImageUrls[0];
              if (beforeUrl && snapshot.artifacts.length > 0) {
                applyStandardSnapshotToMessage(
                  targetConvId,
                  assistantMsgId,
                  {
                    ...snapshot,
                    artifacts: snapshot.artifacts.map((a) => ({ ...a, beforeUrl })),
                  },
                  plannedReply
                );
              } else {
                applyStandardSnapshotToMessage(
                  targetConvId,
                  assistantMsgId,
                  snapshot,
                  plannedReply
                );
              }
            },
          }
        );

        setIsSending(false);
        abortControllerRef.current = null;
        activeModelRequestIdRef.current = null;

        if (!result.ok) {
          setTaskStatus('error');
          setConversations((prev) =>
            prev.map((c) =>
              c.id !== targetConvId
                ? c
                : {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: result.message,
                            status: 'error',
                            retryPrompt: userMessage.content,
                          }
                        : m
                    ),
                  }
            )
          );
          if (preferences.notificationsEnabled) {
            showToast(result.message, 'error');
          }
          return;
        }

        setPendingAttachments([]);
        setEditSourceImage(null);

        if (result.finalSnapshot) {
          const beforeUrl = sourceImageUrls[0];
          const enrichedSnapshot =
            beforeUrl && result.finalSnapshot.artifacts.length > 0
              ? {
                  ...result.finalSnapshot,
                  artifacts: result.finalSnapshot.artifacts.map((a) => ({
                    ...a,
                    beforeUrl,
                  })),
                }
              : result.finalSnapshot;
          applyStandardSnapshotToMessage(
            targetConvId,
            assistantMsgId,
            enrichedSnapshot,
            plannedReply
          );
          if (preferences.notificationsEnabled && result.finalSnapshot.artifacts.length > 0) {
            showToast('Your image is ready.', 'success');
          }
        }
        return;
      }

      const result = await apiClient.streamAgentPrompt(
        {
          conversationId: targetConvId,
          falConversationId: existingFalConvId,
          prompt: userMessage.content,
          model: selectedModel,
          settings,
          attachmentIds,
        },
        {
          signal: controller.signal,
          onSnapshot: (snapshot) => {
            applySnapshotToMessage(targetConvId, assistantMsgId, snapshot);
          },
        }
      );

      setIsSending(false);
      abortControllerRef.current = null;

      if (!result.ok) {
        setTaskStatus('error');
        const hint =
          result.message.includes('AGENT preset') || result.message.includes('403')
            ? `${result.message}\n\nTip: Switch back to the standard Image Engine in Settings → Advanced.`
            : result.message;
        setConversations((prev) =>
          prev.map((c) =>
            c.id !== targetConvId
              ? c
              : {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: hint,
                          status: 'error',
                          retryPrompt: userMessage.content,
                        }
                      : m
                  ),
                }
          )
        );
        return;
      }

      setPendingAttachments([]);
      setEditSourceImage(null);

      if (result.finalSnapshot) {
        applySnapshotToMessage(targetConvId, assistantMsgId, result.finalSnapshot);
      }
    },
    [
      activeConversationId,
      applySnapshotToMessage,
      applyStandardSnapshotToMessage,
      composerInput,
      conversations,
      detectedSeason,
      editSourceImage,
      generationMode,
      isSending,
      pendingAttachments,
      preferences.notificationsEnabled,
      selectedModel,
      settings,
      showToast,
    ]
  );

  const regenerateWithModel = useCallback(
    async (prompt: string, modelId: string) => {
      if (isSending || !prompt.trim()) return;
      setSelectedModel(modelId);
      setGenerationMode('standard');
      await sendMessage(prompt);
    },
    [isSending, sendMessage]
  );

  const submitPendingAnswer = useCallback(
    async (
      messageId: string,
      responseId: string,
      inputRequestId: string,
      answer: AgentAnswerPayload
    ) => {
      if (isSending || !activeConversationId) return;

      setIsSending(true);
      setTaskStatus('generating');
      const controller = new AbortController();
      abortControllerRef.current = controller;

      pushActivity(
        'Submitting response',
        'Sending your answer to continue.',
        'active'
      );

      const result = await apiClient.answerPendingInput(
        {
          responseId,
          inputRequestId,
          answer,
        },
        {
          signal: controller.signal,
          onSnapshot: (snapshot) => {
            applySnapshotToMessage(activeConversationId, messageId, snapshot);
          },
        }
      );

      setIsSending(false);
      abortControllerRef.current = null;

      if (!result.ok) {
        setTaskStatus('error');
        showToast(result.message, 'error');
      } else if (result.finalSnapshot) {
        applySnapshotToMessage(
          activeConversationId,
          messageId,
          result.finalSnapshot
        );
      }
    },
    [activeConversationId, applySnapshotToMessage, isSending, pushActivity, showToast]
  );

  const value: StudioContextValue = {
    activeView,
    setActiveView,
    leftSidebarOpen,
    setLeftSidebarOpen,
    authOpen,
    setAuthOpen,
    authInitialTab,
    openAuth,
    user,
    isGuest,
    authLoading,
    authConfig,
    hasEnteredWorkspace,
    enterAsGuest,
    completeAuthSignIn,
    updateProfileName,
    signOut,
    conversationsHasMore,
    loadMoreConversations,
    onboardingOpen,
    onboardingCompleted,
    completeOnboarding,
    reopenOnboarding,
    preferences,
    resolvedTheme,
    detectedSeason,
    seasonalThemeEnabled,
    setSeasonalThemeEnabled,
    toggleSeasonalTheme,
    setAnimationIntensity,
    setReducedMotion,
    winterSeasonAvailable,
    winterModeActive,
    setWinterMode,
    toggleFavoriteTemplate,
    markTemplateUsed,
    updatePreferences,
    setTheme,
    saveCurrentAsDefaults,
    conversations,
    activeConversation,
    activeConversationId,
    selectConversation,
    createNewConversation,
    renameConversation,
    deleteConversation,
    clearActiveConversation,
    clearAllConversations,
    projects,
    createProject,
    renameProject,
    deleteProject,
    addCreationToProject,
    removeCreationFromProject,
    composerInput,
    setComposerInput,
    pendingAttachments,
    addAttachments,
    removeAttachment,
    editSourceImage,
    startEditingImage,
    useAsReferenceImage,
    clearEditSourceImage,
    selectedModel,
    setSelectedModel,
    generationMode,
    setGenerationMode,
    settings,
    updateSettings,
    taskStatus,
    isSending,
    activities,
    lastOutput,
    allCreations,
    backendHealth,
    refreshBackendHealth,
    sendMessage,
    regenerateWithModel,
    cancelActiveRequest,
    submitPendingAnswer,
    applyPromptTemplate,
    isEnhancingPrompt,
    enhanceComposerPrompt,
    toastMessage,
    showToast,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio must be used within a StudioProvider');
  }
  return ctx;
}
