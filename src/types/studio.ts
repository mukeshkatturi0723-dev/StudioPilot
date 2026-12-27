export type StudioView =
  | 'chat'
  | 'creations'
  | 'projects'
  | 'explore'
  | 'settings'
  | 'profile';

export type GenerationMode = 'agent' | 'standard';

export type ThemePreference = 'dark' | 'light' | 'system';

export type SeasonId = 'winter' | 'summer' | 'monsoon';

export type AnimationIntensity = 'off' | 'subtle' | 'gentle';

export type AssistantIntent =
  | 'general_chat'
  | 'brainstorming'
  | 'image_generation'
  | 'image_edit'
  | 'prompt_improvement'
  | 'image_variation'
  | 'follow_up'
  | 'template_discovery';

export type AuthorizedTextToImageModelId =
  | 'fal-ai/flux/schnell'
  | 'fal-ai/flux/dev'
  | 'google/nano-banana-2.1'
  | 'openai/gpt-image-2';

export type AuthorizedEditModelId =
  | 'google/nano-banana-2.1/edit'
  | 'openai/gpt-image-2/edit';

export type AuthorizedModelId =
  | AuthorizedTextToImageModelId
  | AuthorizedEditModelId;

export type AspectRatioOption =
  | 'auto'
  | '1:1'
  | '16:9'
  | '9:16'
  | '4:3'
  | '3:4'
  | '4:5'
  | '3:2'
  | '2:3'
  | '21:9';

export type QualityTier = 'draft' | 'standard' | 'high';
export type OutputFormatOption = 'png' | 'jpeg' | 'webp';
export type ResolutionTier = '1K' | '2K' | '4K';
export type ThinkingLevel = 'minimal' | 'medium' | 'high';

export type TaskStatus =
  | 'idle'
  | 'queued'
  | 'generating'
  | 'waiting_for_input'
  | 'completed'
  | 'error';

export type MediaType = 'image' | 'video';

export interface Attachment {
  id: string;
  uploadedId?: string;
  falUrl?: string;
  name: string;
  type: MediaType;
  mimeType: string;
  sizeBytes: number;
  previewUrl: string;
  uploadStatus: 'uploading' | 'uploaded' | 'error';
  uploadError?: string;
}

export interface MediaResult {
  id: string;
  type: MediaType;
  status: 'queued' | 'generating' | 'completed' | 'failed';
  url?: string;
  beforeUrl?: string;
  title: string;
  prompt: string;
  model: string;
  width?: number;
  height?: number;
  durationSeconds?: number;
  format?: string;
  createdAt: string;
}

export interface AgentQuestionOption {
  id: string;
  label: string;
  description?: string;
}

export interface AgentQuestion {
  id: string;
  text: string;
  multiple: boolean;
  options: AgentQuestionOption[];
  allow_text: boolean;
}

export type PendingInputRequest =
  | {
      id: string;
      type: 'fal.input_request';
      status: 'pending' | 'answered' | 'rejected' | 'expired' | 'cancelled';
      prompt: string;
      expires_at?: string;
      kind: 'clarification';
      questions: AgentQuestion[];
    }
  | {
      id: string;
      type: 'fal.input_request';
      status: 'pending' | 'answered' | 'rejected' | 'expired' | 'cancelled';
      prompt: string;
      expires_at?: string;
      kind: 'approval';
      target: {
        item_id: string;
        revision: number;
      };
      accepted_answers: Array<'approve' | 'reject'>;
    };

export type AgentAnswerPayload =
  | {
      kind: 'answers';
      answers: Array<{
        question_id: string;
        selected_option_ids: string[];
        text?: string;
      }>;
    }
  | {
      kind: 'approval';
      decision: 'approve' | 'reject';
    };

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  status?: 'sending' | 'done' | 'error';
  mode?: GenerationMode;
  intent?: AssistantIntent;
  plannedPrompt?: string;
  originalPrompt?: string;
  modelUsed?: string;
  selectionReason?: string;
  warnings?: string[];
  responseId?: string;
  attachments?: Attachment[];
  editSourceUrl?: string;
  mediaResults?: MediaResult[];
  pendingInputs?: PendingInputRequest[];
  suggestedTemplates?: string[];
  retryPrompt?: string;
}

export interface Conversation {
  id: string;
  falConversationId?: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
  projectId?: string;
}

export interface StudioProject {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  theme: ThemePreference;
  seasonalThemeEnabled: boolean;
  animationIntensity: AnimationIntensity;
  reducedMotion: boolean;
  winterModeEnabled: boolean;
  favoriteTemplateIds: string[];
  recentTemplateIds: string[];
  defaultModel: 'auto' | AuthorizedModelId;
  defaultAspectRatio: AspectRatioOption;
  defaultQuality: QualityTier;
  defaultResolution: ResolutionTier;
  language: string;
  notificationsEnabled: boolean;
  rememberLastUsed: boolean;
}

export interface PromptCreatorSeed {
  title?: string;
  idea: string;
  category?: string;
  language?: string;
  aspectRatio?: AspectRatioOption;
  styleHint?: string;
}

export interface AgentActivityItem {
  id: string;
  label: string;
  detail: string;
  status: 'info' | 'active' | 'warning' | 'error' | 'done';
  timestamp: string;
}

export interface GenerationSettings {
  aspectRatio: AspectRatioOption;
  quality: QualityTier;
  outputFormat: OutputFormatOption;
  resolution: ResolutionTier;
  thinkingLevel: ThinkingLevel;
  enableWebSearch: boolean;
  durationSeconds: number;
}

export interface ModelOption {
  id: 'auto' | AuthorizedModelId;
  name: string;
  provider: string;
  category: 'auto' | 'text-to-image' | 'image-edit';
  costTier: 'auto' | 'low' | 'medium' | 'high';
  maxReferenceImages: number;
  supportsResolution: boolean;
  supportsThinkingLevel: boolean;
  supportsWebSearch: boolean;
  supportsQualityTier: boolean;
  supportedAspectRatios: AspectRatioOption[];
  supportedOutputFormats: OutputFormatOption[];
  description: string;
  creditNote: string;
}

export type StudioAccountType = 'google' | 'anonymous' | 'email';

export interface StudioUser {
  id: string;
  uid: string;
  email: string;
  name: string;
  displayName: string;
  avatarUrl: string | null;
  photoURL: string | null;
  provider: StudioAccountType;
  accountType: StudioAccountType;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AuthConfig {
  firebaseConfigured: boolean;
  projectId: string | null;
  authDomain: string | null;
  missingEnvVars: string[];
  configError: string | null;
  dbProvider: 'firestore';
  dbPersistentCloud: boolean;
}

export interface BackendHealth {
  connected: boolean;
  phase: number;
  agentSdkIntegrated: boolean;
  falKeyConfigured: boolean;
  authorizedModelsCount?: number;
  reasoningConfigured?: boolean;
  reasoningProvider?: 'openai' | 'gemini' | null;
  authProvider?: 'firebase';
  authConfigured?: boolean;
  dbProvider?: 'firestore';
  dbPersistentCloud?: boolean;
  checkedAt?: string;
}

export interface PromptSuggestion {
  id: string;
  category: string;
  title: string;
  prompt: string;
  recommendedModel: 'auto' | AuthorizedModelId;
  aspectRatio: AspectRatioOption;
}
