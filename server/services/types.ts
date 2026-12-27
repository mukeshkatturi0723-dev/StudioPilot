export type StudioAccountType = 'google' | 'anonymous' | 'email';

export interface StudioUserDto {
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

export interface PersistedPreferencesDto {
  theme: 'dark' | 'light' | 'system';
  seasonalThemeEnabled?: boolean;
  animationIntensity?: 'off' | 'subtle' | 'gentle';
  reducedMotion?: boolean;
  winterModeEnabled: boolean;
  favoriteTemplateIds?: string[];
  recentTemplateIds?: string[];
  defaultModel: string;
  defaultAspectRatio: string;
  defaultQuality: 'draft' | 'standard' | 'high';
  defaultResolution: '1K' | '2K' | '4K';
  language: string;
  notificationsEnabled: boolean;
  rememberLastUsed: boolean;
  updatedAt?: string;
}

export interface PersistedConversationRow {
  id: string;
  title: string;
  falConversationId?: string | null;
  projectId?: string | null;
  updatedAt: string;
  createdAt?: string;
  data: Record<string, unknown>;
}

export interface PersistedProjectRow {
  id: string;
  name: string;
  title?: string;
  description: string;
  projectType?: string;
  status?: 'active' | 'archived';
  itemIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PersistedGenerationRow {
  id: string;
  prompt: string;
  title: string;
  generationType: 'image' | 'video' | 'edit';
  model: string;
  resultUrl: string | null;
  conversationId: string | null;
  projectId: string | null;
  width?: number | null;
  height?: number | null;
  format?: string | null;
  status: 'queued' | 'generating' | 'completed' | 'failed';
  createdAt: string;
  updatedAt?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}
