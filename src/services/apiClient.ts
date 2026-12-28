import { getFirebaseIdToken } from './firebaseAuthService';
import type {
  AgentActivityItem,
  AgentAnswerPayload,
  AssistantIntent,
  BackendHealth,
  Conversation,
  GenerationSettings,
  MediaResult,
  PendingInputRequest,
  SeasonId,
  StudioProject,
  StudioUser,
  UserPreferences,
} from '../types/studio';

export interface AssistantPlanResponse {
  intent: AssistantIntent;
  shouldGenerateImage: boolean;
  shouldEditImage: boolean;
  assistantReply: string;
  enhancedPrompt: string | null;
  suggestedAspectRatio: string | null;
  suggestedTemplateKeywords: string[];
  planningNotes: {
    subject?: string;
    entities?: string[];
    location?: string;
    lighting?: string;
    composition?: string;
  } | null;
  usedLlm: boolean;
  provider: 'gemini' | 'openai' | 'guardrail';
}

export interface AgentChatPayload {
  conversationId: string;
  falConversationId?: string;
  prompt: string;
  model: string;
  settings: GenerationSettings;
  attachmentIds: string[];
}

export interface AgentSnapshotResponse {
  responseId: string;
  falConversationId: string;
  status: 'queued' | 'in_progress' | 'completed' | 'incomplete' | 'failed' | 'cancelled';
  phase: 'queued' | 'running' | 'waiting_for_input' | 'cancelling' | 'finished';
  outputText: string;
  artifacts: MediaResult[];
  pendingInputs: PendingInputRequest[];
  activities: AgentActivityItem[];
  error: { code: string; message: string } | null;
}

export interface StandardModelSnapshotResponse {
  requestId: string;
  mode: 'standard';
  status: 'queued' | 'in_progress' | 'completed' | 'failed';
  modelUsed?: string;
  selectionReason?: string;
  outputText: string;
  artifacts: MediaResult[];
  activities: AgentActivityItem[];
  warnings?: string[];
  error: { code: string; message: string } | null;
}

export interface StandardModelPayload {
  conversationId: string;
  prompt: string;
  model: string;
  autoMode: boolean;
  settings: GenerationSettings;
  attachmentIds: string[];
  sourceImageUrls: string[];
}

export interface UploadedAttachmentDto {
  id: string;
  name: string;
  type: 'image';
  mimeType: string;
  sizeBytes: number;
  falUrl?: string;
}

export interface PersistedGenerationDto {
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
}

function formatHttpStatusError(status: number, fallbackMessage?: string): string {
  if (fallbackMessage) return fallbackMessage;
  switch (status) {
    case 400:
      return 'Invalid generation request. Please check your prompt, aspect ratio, or attached image.';
    case 401:
      return 'Your session has expired or is unauthorized. Please sign in again and retry.';
    case 403:
      return 'Access denied by the AI service or server (HTTP 403). Verify server API credentials and permissions.';
    case 404:
      return 'The requested backend API endpoint or model was not found (HTTP 404).';
    case 429:
      return 'Rate limit reached (HTTP 429). Please wait a few seconds and click Retry.';
    case 502:
    case 503:
    case 504:
      return `The AI image service or backend is temporarily unavailable (HTTP ${status}). Please click Retry.`;
    case 500:
      return 'Server error while generating your image (HTTP 500). Please click Retry or check backend logs.';
    default:
      return `Request failed (HTTP ${status}).`;
  }
}

class ApiClient {
  private readonly baseUrl = '/api';

  private async getAuthHeaders(forceRefresh = false): Promise<Record<string, string>> {
    const idToken = await getFirebaseIdToken(forceRefresh);
    return idToken ? { Authorization: `Bearer ${idToken}` } : {};
  }

  /**
   * Executes an authenticated fetch with automatic single token refresh
   * when Firebase reports an expired ID token (`401`).
   */
  private async fetchWithAuth(
    url: string,
    init: RequestInit = {}
  ): Promise<Response> {
    const authHeaders = await this.getAuthHeaders(false);
    const mergedHeaders = new Headers(init.headers);
    if (authHeaders.Authorization) {
      mergedHeaders.set('Authorization', authHeaders.Authorization);
    }

    const res = await fetch(url, { ...init, headers: mergedHeaders });
    if (res.status !== 401) return res;

    // Retry once with a force-refreshed Firebase ID token
    const refreshed = await this.getAuthHeaders(true);
    if (!refreshed.Authorization || refreshed.Authorization === authHeaders.Authorization) {
      return res;
    }
    mergedHeaders.set('Authorization', refreshed.Authorization);
    return fetch(url, { ...init, headers: mergedHeaders });
  }

  public async checkHealth(): Promise<BackendHealth> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        return {
          connected: false,
          phase: 2,
          agentSdkIntegrated: false,
          falKeyConfigured: false,
          checkedAt: new Date().toISOString(),
        };
      }

      const data = (await response.json()) as {
        phase?: number;
        agentSdkIntegrated?: boolean;
        falKeyConfigured?: boolean;
        reasoningConfigured?: boolean;
        reasoningProvider?: 'openai' | 'gemini' | null;
        authProvider?: 'firebase';
        authConfigured?: boolean;
        dbProvider?: 'firestore';
        dbPersistentCloud?: boolean;
        authorizedModelsCount?: number;
      };

      return {
        connected: true,
        phase: data.phase ?? 2,
        agentSdkIntegrated: Boolean(data.agentSdkIntegrated),
        falKeyConfigured: Boolean(data.falKeyConfigured),
        reasoningConfigured: Boolean(data.reasoningConfigured),
        reasoningProvider: data.reasoningProvider ?? null,
        authProvider: data.authProvider ?? 'firebase',
        authConfigured: Boolean(data.authConfigured),
        dbProvider: data.dbProvider ?? 'firestore',
        dbPersistentCloud: Boolean(data.dbPersistentCloud),
        authorizedModelsCount: data.authorizedModelsCount,
        checkedAt: new Date().toISOString(),
      };
    } catch {
      return {
        connected: false,
        phase: 2,
        agentSdkIntegrated: false,
        falKeyConfigured: false,
        checkedAt: new Date().toISOString(),
      };
    }
  }

  public async uploadFiles(
    files: File[]
  ): Promise<
    { ok: true; attachments: UploadedAttachmentDto[] } | { ok: false; message: string }
  > {
    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append('files', file);
      }

      const response = await this.fetchWithAuth(`${this.baseUrl}/uploads`, {
        method: 'POST',
        body: formData,
      });

      const data = (await response.json()) as {
        attachments?: UploadedAttachmentDto[];
        message?: string;
      };

      if (!response.ok || !data.attachments) {
        return {
          ok: false,
          message: data.message ?? `Upload failed (HTTP ${response.status}).`,
        };
      }

      return { ok: true, attachments: data.attachments };
    } catch {
      return {
        ok: false,
        message: 'Could not reach backend upload endpoint (/api/uploads).',
      };
    }
  }

  public buildDownloadUrl(url: string, filename: string): string {
    const params = new URLSearchParams({ url, filename });
    return `${this.baseUrl}/media/download?${params.toString()}`;
  }

  public async downloadMedia(
    url: string,
    filename: string
  ): Promise<{ ok: true } | { ok: false; message: string }> {
    try {
      const proxyUrl = this.buildDownloadUrl(url, filename);
      const response = await this.fetchWithAuth(proxyUrl);
      if (!response.ok) {
        let message = `Download failed (HTTP ${response.status}).`;
        try {
          const err = (await response.json()) as { message?: string };
          if (err.message) message = err.message;
        } catch {
          // Use default message
        }
        return { ok: false, message };
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      return { ok: true };
    } catch {
      return {
        ok: false,
        message: 'Could not download image through the backend proxy.',
      };
    }
  }

  private async consumeSseStream<TSnapshot extends object>(
    url: string,
    body: unknown,
    handlers: {
      onSnapshot: (snapshot: TSnapshot) => void;
      signal?: AbortSignal;
    }
  ): Promise<{ ok: true; finalSnapshot: TSnapshot | null } | { ok: false; message: string }> {
    try {
      const response = await this.fetchWithAuth(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify(body),
        signal: handlers.signal,
      });

      if (!response.ok) {
        let serverMessage: string | undefined;
        try {
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const errJson = (await response.json()) as { message?: string };
            if (errJson.message) serverMessage = errJson.message;
          } else {
            const text = (await response.text()).trim();
            if (text && !text.startsWith('<') && text.length <= 240) {
              serverMessage = text;
            }
          }
        } catch {
          // Use status-mapped message
        }
        return { ok: false, message: formatHttpStatusError(response.status, serverMessage) };
      }

      if (!response.body) {
        return { ok: false, message: 'Streaming response body is unavailable.' };
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let lastSnapshot: TSnapshot | null = null;
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const rawEvents = buffer.split('\n\n');
        buffer = rawEvents.pop() ?? '';

        for (const rawEvent of rawEvents) {
          if (!rawEvent.trim() || rawEvent.trim().startsWith(':')) continue;
          let eventName = 'message';
          const dataLines: string[] = [];

          for (const line of rawEvent.split('\n')) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (dataLines.length === 0) continue;
          const payloadText = dataLines.join('\n');

          try {
            const parsed = JSON.parse(payloadText) as Record<string, unknown>;
            if (eventName === 'error') {
              streamError =
                typeof parsed.message === 'string'
                  ? parsed.message
                  : 'Stream error.';
            } else if (eventName === 'snapshot' || eventName === 'done') {
              if ('responseId' in parsed || 'requestId' in parsed) {
                const snap = parsed as unknown as TSnapshot;
                lastSnapshot = snap;
                handlers.onSnapshot(snap);
              }
            }
          } catch {
            // Ignore malformed SSE frame
          }
        }
      }

      if (streamError) {
        return { ok: false, message: streamError };
      }

      return { ok: true, finalSnapshot: lastSnapshot };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return { ok: false, message: 'Request cancelled by user.' };
      }
      return {
        ok: false,
        message:
          'Could not reach the StudioPilot Node.js backend. Ensure `npm run dev:server` is running.',
      };
    }
  }

  public async streamAgentPrompt(
    payload: AgentChatPayload,
    handlers: {
      onSnapshot: (snapshot: AgentSnapshotResponse) => void;
      signal?: AbortSignal;
    }
  ) {
    return this.consumeSseStream<AgentSnapshotResponse>(
      `${this.baseUrl}/agent/stream`,
      payload,
      handlers
    );
  }

  public async planAssistantTurn(payload: {
    message: string;
    history: Array<{ role: 'user' | 'assistant'; content: string; hasImage?: boolean; promptUsed?: string }>;
    hasAttachments: boolean;
    hasEditSource: boolean;
    lastGeneratedPrompt?: string | null;
    lastGeneratedImageUrl?: string | null;
    clientDateIso?: string;
    season?: SeasonId;
    signal?: AbortSignal;
  }): Promise<AssistantPlanResponse | null> {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await this.fetchWithAuth(`${this.baseUrl}/assistant/plan`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: payload.message,
            history: payload.history,
            hasAttachments: payload.hasAttachments,
            hasEditSource: payload.hasEditSource,
            lastGeneratedPrompt: payload.lastGeneratedPrompt ?? null,
            lastGeneratedImageUrl: payload.lastGeneratedImageUrl ?? null,
            clientDateIso: payload.clientDateIso ?? new Date().toISOString(),
            season: payload.season,
          }),
          signal: payload.signal,
        });
        if (response.ok) {
          return (await response.json()) as AssistantPlanResponse;
        }
        if (response.status >= 500 && attempt === 0 && !payload.signal?.aborted) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        return null;
      } catch {
        if (payload.signal?.aborted || attempt === 1) return null;
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    return null;
  }

  public async streamStandardImage(
    payload: StandardModelPayload,
    handlers: {
      onSnapshot: (snapshot: StandardModelSnapshotResponse) => void;
      signal?: AbortSignal;
    }
  ) {
    return this.consumeSseStream<StandardModelSnapshotResponse>(
      `${this.baseUrl}/models/stream`,
      payload,
      handlers
    );
  }

  public async cancelStandardRequest(requestId: string): Promise<void> {
    try {
      await this.fetchWithAuth(`${this.baseUrl}/models/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId }),
      });
    } catch {
      // Best-effort cancellation
    }
  }

  public async answerPendingInput(
    payload: {
      responseId: string;
      inputRequestId: string;
      answer: AgentAnswerPayload;
      promptContext?: string;
    },
    handlers: {
      onSnapshot: (snapshot: AgentSnapshotResponse) => void;
      signal?: AbortSignal;
    }
  ) {
    return this.consumeSseStream<AgentSnapshotResponse>(
      `${this.baseUrl}/agent/answer`,
      payload,
      handlers
    );
  }

  public async cancelAgentResponse(responseId: string): Promise<void> {
    try {
      await this.fetchWithAuth(`${this.baseUrl}/agent/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ responseId }),
      });
    } catch {
      // Best-effort cancellation
    }
  }

  public async getServerAuthProfile(): Promise<{
    ok: boolean;
    user: StudioUser | null;
    dbProvider: 'firestore';
    dbPersistentCloud: boolean;
  }> {
    try {
      const response = await this.fetchWithAuth(`${this.baseUrl}/auth/me`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        return { ok: false, user: null, dbProvider: 'firestore', dbPersistentCloud: false };
      }
      const data = (await response.json()) as {
        user?: StudioUser;
        dbProvider?: 'firestore';
        dbPersistentCloud?: boolean;
      };
      return {
        ok: true,
        user: data.user ?? null,
        dbProvider: data.dbProvider ?? 'firestore',
        dbPersistentCloud: Boolean(data.dbPersistentCloud),
      };
    } catch {
      return { ok: false, user: null, dbProvider: 'firestore', dbPersistentCloud: false };
    }
  }

  public async updateServerProfile(patch: {
    name?: string;
    displayName?: string;
    onboardingCompleted?: boolean;
  }): Promise<StudioUser | null> {
    try {
      const response = await this.fetchWithAuth(`${this.baseUrl}/auth/profile`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!response.ok) return null;
      const data = (await response.json()) as { user?: StudioUser };
      return data.user ?? null;
    } catch {
      return null;
    }
  }

  public async fetchWorkspaceSync(): Promise<{
    conversations: Conversation[];
    conversationsPage?: { nextCursor: string | null; hasMore: boolean };
    projects: StudioProject[];
    preferences?: Partial<UserPreferences> | null;
    generations?: PersistedGenerationDto[];
    generationsPage?: { nextCursor: string | null; hasMore: boolean };
    dbProvider: 'firestore';
    dbPersistentCloud: boolean;
  } | null> {
    try {
      const response = await this.fetchWithAuth(`${this.baseUrl}/workspace/sync`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return null;
      const data = (await response.json()) as {
        conversations?: Conversation[];
        conversationsPage?: { nextCursor: string | null; hasMore: boolean };
        projects?: StudioProject[];
        preferences?: Partial<UserPreferences> | null;
        generations?: PersistedGenerationDto[];
        generationsPage?: { nextCursor: string | null; hasMore: boolean };
        dbProvider?: 'firestore';
        dbPersistentCloud?: boolean;
      };
      return {
        conversations: Array.isArray(data.conversations) ? data.conversations : [],
        conversationsPage: data.conversationsPage,
        projects: Array.isArray(data.projects) ? data.projects : [],
        preferences: data.preferences ?? null,
        generations: Array.isArray(data.generations) ? data.generations : [],
        generationsPage: data.generationsPage,
        dbProvider: data.dbProvider ?? 'firestore',
        dbPersistentCloud: Boolean(data.dbPersistentCloud),
      };
    } catch {
      return null;
    }
  }

  public async pushWorkspaceSync(payload: {
    conversations?: Conversation[];
    projects?: StudioProject[];
    preferences?: Partial<UserPreferences>;
  }): Promise<boolean> {
    try {
      const response = await this.fetchWithAuth(`${this.baseUrl}/workspace/sync`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  public async fetchMoreConversations(cursor: string, limit = 20): Promise<{
    conversations: Conversation[];
    nextCursor: string | null;
    hasMore: boolean;
  } | null> {
    try {
      const params = new URLSearchParams({ cursor, limit: String(limit) });
      const response = await this.fetchWithAuth(
        `${this.baseUrl}/workspace/conversations?${params.toString()}`
      );
      if (!response.ok) return null;
      return (await response.json()) as {
        conversations: Conversation[];
        nextCursor: string | null;
        hasMore: boolean;
      };
    } catch {
      return null;
    }
  }

  public async clearAllConversationsOnServer(): Promise<boolean> {
    try {
      const response = await this.fetchWithAuth(`${this.baseUrl}/workspace/conversations`, {
        method: 'DELETE',
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  public async deleteAccountOnServer(): Promise<
    { ok: true; firestoreDeleted: boolean; authDeleted: boolean } | { ok: false; code?: string; message: string }
  > {
    try {
      const response = await this.fetchWithAuth(`${this.baseUrl}/auth/account`, {
        method: 'DELETE',
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        firestoreDeleted?: boolean;
        authDeleted?: boolean;
      };
      if (!response.ok || !data.ok) {
        return {
          ok: false,
          code: data.error,
          message: data.message ?? `Could not delete account (HTTP ${response.status}).`,
        };
      }
      return {
        ok: true,
        firestoreDeleted: Boolean(data.firestoreDeleted),
        authDeleted: Boolean(data.authDeleted),
      };
    } catch {
      return {
        ok: false,
        message: 'Could not reach the server to delete your account.',
      };
    }
  }

  public async fetchGenerations(params?: {
    cursor?: string;
    limit?: number;
    projectId?: string;
  }): Promise<{
    generations: PersistedGenerationDto[];
    nextCursor: string | null;
    hasMore: boolean;
  } | null> {
    try {
      const query = new URLSearchParams();
      if (params?.cursor) query.set('cursor', params.cursor);
      if (params?.limit) query.set('limit', String(params.limit));
      if (params?.projectId) query.set('projectId', params.projectId);
      const response = await this.fetchWithAuth(
        `${this.baseUrl}/workspace/generations?${query.toString()}`
      );
      if (!response.ok) return null;
      return (await response.json()) as {
        generations: PersistedGenerationDto[];
        nextCursor: string | null;
        hasMore: boolean;
      };
    } catch {
      return null;
    }
  }
}

export const apiClient = new ApiClient();
