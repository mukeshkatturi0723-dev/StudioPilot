import { createFalClient } from '@fal-ai/client';
import type {
  AgentAnswer,
  AgentArtifact,
  AgentClient,
  AgentGenerationPreferences,
  AgentInputContent,
  AgentInputRequest,
  AgentRequest,
  AgentResponseView,
} from '@fal-ai/client';
import { getFalApiKey } from '../config/env.ts';
import { AppConfigError } from './errorUtils.ts';
import { storageService, type UploadedAttachmentRecord } from './storageService.ts';

export interface AgentRunRequest {
  conversationId: string;
  falConversationId?: string;
  prompt: string;
  model?: string;
  settings: {
    aspectRatio: string;
    quality: string;
    outputFormat: string;
    durationSeconds?: number;
  };
  attachmentIds?: string[];
}

export interface MappedMediaResult {
  id: string;
  type: 'image' | 'video';
  status: 'completed' | 'failed';
  url?: string;
  title: string;
  prompt: string;
  model: string;
  width?: number;
  height?: number;
  format?: string;
  createdAt: string;
}

export interface MappedAgentActivity {
  id: string;
  label: string;
  detail: string;
  status: 'active' | 'done' | 'info';
  timestamp: string;
}

export interface MappedAgentResponse {
  responseId: string;
  falConversationId: string;
  status: AgentResponseView['status'];
  phase: AgentResponseView['fal']['phase'];
  outputText: string;
  artifacts: MappedMediaResult[];
  pendingInputs: AgentInputRequest[];
  activities: MappedAgentActivity[];
  error: { code: string; message: string } | null;
}

export interface AgentServiceStatus {
  sdkIntegrated: boolean;
  falKeyConfigured: boolean;
  phase: number;
  message: string;
}

export { AppConfigError as AgentConfigError };

const SUPPORTED_ASPECT_RATIOS = new Set<
  NonNullable<AgentGenerationPreferences['aspect_ratio']>
>(['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9']);

export class FalAgentService {
  private createAgentClient(): AgentClient {
    const apiKey = getFalApiKey();
    if (!apiKey) {
      throw new AppConfigError(
        'FAL_KEY is not configured on the server. Add a valid FAL_KEY with the AGENT permission preset to your .env file and restart the backend.'
      );
    }

    const client = createFalClient({ credentials: apiKey });
    return client.agent;
  }

  public getStatus(): AgentServiceStatus {
    const hasKey = Boolean(getFalApiKey());
    return {
      sdkIntegrated: true,
      falKeyConfigured: hasKey,
      phase: 2,
      message: hasKey
        ? 'Legacy Agent SDK available (optional; requires AGENT preset key).'
        : 'FAL_KEY is not set in server .env.',
    };
  }

  public async uploadAttachment(file: {
    buffer: Buffer;
    originalname: string;
    mimetype: string;
    size: number;
  }): Promise<Omit<UploadedAttachmentRecord, 'falUrl' | 'createdAt'>> {
    return storageService.uploadImage(file);
  }

  private buildAgentRequest(request: AgentRunRequest): AgentRequest {
    const resolvedAttachments: UploadedAttachmentRecord[] =
      request.attachmentIds && request.attachmentIds.length > 0
        ? storageService.resolveAttachmentIds(request.attachmentIds).found
        : [];

    const aspectHint = request.settings?.aspectRatio;
    const mappedRatio =
      aspectHint &&
      SUPPORTED_ASPECT_RATIOS.has(
        aspectHint as NonNullable<AgentGenerationPreferences['aspect_ratio']>
      )
        ? (aspectHint as NonNullable<AgentGenerationPreferences['aspect_ratio']>)
        : undefined;

    const promptText =
      !mappedRatio && aspectHint
        ? `${request.prompt.trim()}\n\n[Preferred aspect ratio: ${aspectHint}]`
        : request.prompt.trim();

    let input: AgentRequest['input'];
    if (resolvedAttachments.length > 0) {
      const content: AgentInputContent[] = resolvedAttachments.map((att) => ({
        type: 'input_image',
        image_url: att.falUrl,
      }));
      content.push({ type: 'input_text', text: promptText });
      input = [{ role: 'user', content }];
    } else {
      input = promptText;
    }

    const preferences: AgentGenerationPreferences = {};
    if (mappedRatio) {
      preferences.aspect_ratio = mappedRatio;
    }
    if (request.settings?.durationSeconds) {
      preferences.duration = request.settings.durationSeconds;
    }

    const falOptions: AgentRequest['fal'] = {};
    if (Object.keys(preferences).length > 0) {
      falOptions.generation_settings_overrides = { preferences };
    }

    const agentRequest: AgentRequest = {
      input,
      ...(Object.keys(falOptions).length > 0 ? { fal: falOptions } : {}),
      ...(request.falConversationId
        ? { conversation: request.falConversationId }
        : {}),
    };

    return agentRequest;
  }

  private mapArtifacts(
    artifacts: AgentArtifact[],
    prompt: string,
    modelLabel: string
  ): MappedMediaResult[] {
    const mapped: MappedMediaResult[] = [];

    for (const artifact of artifacts) {
      if (artifact.kind !== 'media' || !artifact.files?.length) continue;
      if (artifact.media_type !== 'image' && artifact.media_type !== 'video') {
        continue;
      }

      const primaryFile = artifact.files[0];
      const ext = primaryFile.mime_type.split('/')[1]?.split('+')[0];

      mapped.push({
        id: artifact.id,
        type: artifact.media_type,
        status: 'completed',
        url: primaryFile.url,
        title:
          artifact.media_type === 'video'
            ? 'Generated Video'
            : 'Generated Image',
        prompt,
        model: modelLabel,
        format: ext,
        createdAt: new Date().toISOString(),
      });
    }

    return mapped;
  }

  public mapResponseView(
    view: AgentResponseView,
    prompt: string,
    modelLabel = 'fal Creative Agent'
  ): MappedAgentResponse {
    const activities: MappedAgentActivity[] = (view.fal.activities ?? []).map(
      (act) => ({
        id: act.id,
        label: act.label,
        detail:
          act.kind === 'reasoning'
            ? act.content
            : `Tool: ${act.name ?? act.node}`,
        status: act.status === 'running' ? 'active' : 'done',
        timestamp: new Date(act.started_at).toISOString(),
      })
    );

    const pendingInputs = (view.pending_inputs ?? []).filter(
      (req) => req.status === 'pending'
    );

    return {
      responseId: view.id,
      falConversationId: view.fal.conversation_id,
      status: view.status,
      phase: view.fal.phase,
      outputText: view.output_text ?? '',
      artifacts: this.mapArtifacts(view.artifacts ?? [], prompt, modelLabel),
      pendingInputs,
      activities,
      error: view.error
        ? { code: view.error.code, message: view.error.message }
        : null,
    };
  }

  public async runAgentTurn(
    request: AgentRunRequest,
    signal?: AbortSignal
  ): Promise<MappedAgentResponse> {
    const agent = this.createAgentClient();
    const agentRequest = this.buildAgentRequest(request);
    const view = await agent.run(agentRequest, {
      signal,
      timeoutMs: 180_000,
    });
    return this.mapResponseView(view, request.prompt, request.model);
  }

  public async streamAgentTurn(
    request: AgentRunRequest,
    onSnapshot: (snapshot: MappedAgentResponse) => void,
    signal?: AbortSignal
  ): Promise<MappedAgentResponse | null> {
    const agent = this.createAgentClient();
    const agentRequest = this.buildAgentRequest(request);

    let lastMapped: MappedAgentResponse | null = null;
    for await (const view of agent.stream(agentRequest, {
      signal,
      timeoutMs: 300_000,
    })) {
      lastMapped = this.mapResponseView(view, request.prompt, request.model);
      onSnapshot(lastMapped);
    }

    return lastMapped;
  }

  public async answerPendingInput(
    params: {
      responseId: string;
      inputRequestId: string;
      answer: AgentAnswer;
      promptContext?: string;
    },
    onSnapshot: (snapshot: MappedAgentResponse) => void,
    signal?: AbortSignal
  ): Promise<MappedAgentResponse | null> {
    const agent = this.createAgentClient();

    const answeredView = await agent.responses.answer(
      params.responseId,
      {
        input_request_id: params.inputRequestId,
        answer: params.answer,
      },
      { signal, timeoutMs: 60_000 }
    );

    let lastMapped = this.mapResponseView(
      answeredView,
      params.promptContext ?? ''
    );
    onSnapshot(lastMapped);

    if (
      answeredView.fal.phase !== 'finished' &&
      answeredView.fal.phase !== 'waiting_for_input'
    ) {
      for await (const view of agent.responses.stream(params.responseId, {
        signal,
        timeoutMs: 300_000,
      })) {
        lastMapped = this.mapResponseView(view, params.promptContext ?? '');
        onSnapshot(lastMapped);
      }
    }

    return lastMapped;
  }

  public async cancelResponse(responseId: string): Promise<void> {
    const agent = this.createAgentClient();
    await agent.responses.cancel(responseId);
  }
}

export const falAgentService = new FalAgentService();
