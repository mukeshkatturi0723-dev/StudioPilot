import { ApiError, createFalClient, type Result } from '@fal-ai/client';
import { getFalApiKey } from '../config/env.ts';
import {
  MODEL_SPECS,
  ModelValidationError,
  buildAuthorizedModelPayload,
  normalizeSettings,
  type AuthorizedModelId,
  type OutputFormatOption,
} from '../config/modelRegistry.ts';
import { AppConfigError, formatApiError } from './errorUtils.ts';
import type { MappedAgentActivity, MappedMediaResult } from './falAgentService.ts';
import { isAllowedFalMediaUrl, storageService } from './storageService.ts';

export interface StandardModelRequest {
  conversationId?: string;
  prompt: string;
  model?: string;
  autoMode?: boolean;
  settings?: Record<string, unknown>;
  attachmentIds?: string[];
  sourceImageUrls?: string[];
}

export interface StandardModelSnapshot {
  requestId: string;
  mode: 'standard';
  status: 'queued' | 'in_progress' | 'completed' | 'failed';
  modelUsed: AuthorizedModelId;
  selectionReason: string;
  outputText: string;
  artifacts: MappedMediaResult[];
  activities: MappedAgentActivity[];
  warnings?: string[];
  error: { code: string; message: string } | null;
}

interface FalImageFile {
  url?: string;
  width?: number;
  height?: number;
  content_type?: string;
}

interface FalImageOutput {
  images?: FalImageFile[];
  description?: string;
  seed?: number;
  has_nsfw_concepts?: boolean[];
}

interface ActiveQueueJob {
  endpointId: AuthorizedModelId;
  requestId: string;
}

function inferFormat(
  contentType: string | undefined,
  fallback: OutputFormatOption
): OutputFormatOption {
  if (!contentType) return fallback;
  if (contentType.includes('png')) return 'png';
  if (contentType.includes('webp')) return 'webp';
  if (contentType.includes('jpeg') || contentType.includes('jpg')) return 'jpeg';
  return fallback;
}

export class FalModelService {
  private readonly activeJobs = new Map<string, ActiveQueueJob>();

  private createClient() {
    const apiKey = getFalApiKey();
    if (!apiKey) {
      throw new AppConfigError(
        'FAL_KEY is not configured on the server. Add a valid FAL_KEY to your .env file and restart the backend.'
      );
    }
    return createFalClient({ credentials: apiKey });
  }

  public async cancelRequest(requestId: string): Promise<boolean> {
    const job = this.activeJobs.get(requestId);
    if (!job) return false;
    this.activeJobs.delete(requestId);
    try {
      const client = this.createClient();
      await client.queue.cancel(job.endpointId, { requestId: job.requestId });
      return true;
    } catch {
      return false;
    }
  }

  public async streamImageGeneration(
    request: StandardModelRequest,
    onSnapshot: (snapshot: StandardModelSnapshot) => void,
    signal?: AbortSignal
  ): Promise<StandardModelSnapshot> {
    const attachmentIds = Array.isArray(request.attachmentIds)
      ? request.attachmentIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];

    const sourceImageUrls = Array.isArray(request.sourceImageUrls)
      ? request.sourceImageUrls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      : [];

    const imageUrls: string[] = [];

    for (const url of sourceImageUrls) {
      if (!isAllowedFalMediaUrl(url)) {
        throw new ModelValidationError(
          'Source image URL must be a valid HTTPS fal.media URL.'
        );
      }
      if (!imageUrls.includes(url)) {
        imageUrls.push(url);
      }
    }

    if (attachmentIds.length > 0) {
      const { found, missing } = storageService.resolveAttachmentIds(attachmentIds);
      for (const att of found) {
        if (!imageUrls.includes(att.falUrl)) {
          imageUrls.push(att.falUrl);
        }
      }
      // On serverless deployments (e.g. Vercel), /api/uploads and /api/models/stream may run
      // on different instances; rely on validated sourceImageUrls when available.
      if (missing.length > 0 && imageUrls.length === 0) {
        throw new ModelValidationError(
          `One or more reference attachments have expired or were lost after a server restart (${missing.length} missing). Please re-upload your image.`
        );
      }
    }

    const settings = normalizeSettings(request.settings);
    const isAutoMode =
      Boolean(request.autoMode) || !request.model || request.model === 'auto';
    const primary = buildAuthorizedModelPayload({
      requestedModel: request.model,
      autoMode: request.autoMode,
      prompt: request.prompt,
      settings,
      imageUrls,
    });

    const fallbackOrder: Record<AuthorizedModelId, AuthorizedModelId[]> = {
      'google/nano-banana-2.1': ['openai/gpt-image-2', 'fal-ai/flux/dev', 'fal-ai/flux/schnell'],
      'openai/gpt-image-2': ['google/nano-banana-2.1', 'fal-ai/flux/dev', 'fal-ai/flux/schnell'],
      'fal-ai/flux/dev': ['fal-ai/flux/schnell'],
      'fal-ai/flux/schnell': [],
      'openai/gpt-image-2/edit': ['google/nano-banana-2.1/edit'],
      'google/nano-banana-2.1/edit': imageUrls.length <= 16 ? ['openai/gpt-image-2/edit'] : [],
    };

    const candidateModels: AuthorizedModelId[] = isAutoMode
      ? [primary.payload.modelId, ...fallbackOrder[primary.payload.modelId]]
      : [primary.payload.modelId];

    const client = this.createClient();
    const localJobKey = `std_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let lastError: unknown = null;

    for (let attemptIdx = 0; attemptIdx < candidateModels.length; attemptIdx++) {
      const subscribeTimeoutMs = process.env.VERCEL
        ? attemptIdx === 0
          ? 40_000
          : 18_000
        : 150_000;
      const attemptModelId = candidateModels[attemptIdx];
      const isFallback = attemptIdx > 0;
      const { payload, selectionReason } = isFallback
        ? buildAuthorizedModelPayload({
            requestedModel: attemptModelId,
            autoMode: false,
            prompt: request.prompt,
            settings,
            imageUrls,
          })
        : primary;

      const spec = MODEL_SPECS[payload.modelId];
      let currentRequestId = localJobKey;
      let enqueuedRequestId: string | null = null;

      const activities: MappedAgentActivity[] = [
        {
          id: `act_route_${Date.now()}_${attemptIdx}`,
          label: isFallback
            ? 'Fallback Model Selected'
            : spec.mode === 'image-edit'
              ? 'Image Edit Selected'
              : 'Model Selected',
          detail: isFallback
            ? `Switched to ${spec.name} (${payload.modelId}) after previous model failed.`
            : `${spec.name} (${payload.modelId}) — ${selectionReason}`,
          status: 'info',
          timestamp: new Date().toISOString(),
        },
        ...payload.warnings.map((warning, idx) => ({
          id: `act_warn_${Date.now()}_${idx}`,
          label: 'Parameter Adjusted',
          detail: warning,
          status: 'info' as const,
          timestamp: new Date().toISOString(),
        })),
      ];

      onSnapshot({
        requestId: currentRequestId,
        mode: 'standard',
        status: 'queued',
        modelUsed: payload.modelId,
        selectionReason: isFallback
          ? `Fallback to ${spec.name} after ${MODEL_SPECS[candidateModels[attemptIdx - 1]].name} was unavailable.`
          : selectionReason,
        outputText: isFallback
          ? `Retrying with ${spec.name}...`
          : `Submitting ${spec.mode === 'image-edit' ? 'edit' : 'generation'} job to ${spec.name}...`,
        artifacts: [],
        activities: [...activities],
        warnings: payload.warnings.length > 0 ? payload.warnings : undefined,
        error: null,
      });

      if (signal?.aborted) {
        throw new Error('Request cancelled by user.');
      }

      const onAbort = () => {
        if (enqueuedRequestId) {
          void this.cancelRequest(enqueuedRequestId);
        }
      };
      signal?.addEventListener('abort', onAbort, { once: true });

      try {
        const result = (await client.subscribe(
          payload.modelId as Parameters<typeof client.subscribe>[0],
          {
            input: payload.input as never,
            logs: true,
            timeout: subscribeTimeoutMs,
            onEnqueue: (requestId) => {
              enqueuedRequestId = requestId;
              currentRequestId = requestId;
              this.activeJobs.set(requestId, {
                endpointId: payload.modelId,
                requestId,
              });

              if (signal?.aborted) {
                void this.cancelRequest(requestId);
                return;
              }

              activities.unshift({
                id: `act_enqueue_${requestId}`,
                label: 'Queued on fal.ai',
                detail: `${spec.name} · Request ${requestId}`,
                status: 'active',
                timestamp: new Date().toISOString(),
              });

              onSnapshot({
                requestId: currentRequestId,
                mode: 'standard',
                status: 'queued',
                modelUsed: payload.modelId,
                selectionReason,
                outputText: `Queued on ${spec.name} (${requestId})...`,
                artifacts: [],
                activities: activities.slice(0, 10),
                warnings: payload.warnings.length > 0 ? payload.warnings : undefined,
                error: null,
              });
            },
            onQueueUpdate: (update) => {
              if (signal?.aborted) return;

              if (update.status === 'IN_PROGRESS') {
                const latestLogs =
                  'logs' in update && Array.isArray(update.logs)
                    ? update.logs.map((l) => l.message).filter(Boolean)
                    : [];

                const detail =
                  latestLogs[latestLogs.length - 1] ?? `Running ${spec.name}...`;

                activities.unshift({
                  id: `act_prog_${Date.now()}`,
                  label: spec.mode === 'image-edit' ? 'Editing image' : 'Generating image',
                  detail,
                  status: 'active',
                  timestamp: new Date().toISOString(),
                });

                onSnapshot({
                  requestId: currentRequestId,
                  mode: 'standard',
                  status: 'in_progress',
                  modelUsed: payload.modelId,
                  selectionReason,
                  outputText:
                    latestLogs.length > 0
                      ? `${spec.name}: ${detail}`
                      : `${spec.mode === 'image-edit' ? 'Editing' : 'Generating'} with ${spec.name}...`,
                  artifacts: [],
                  activities: activities.slice(0, 10),
                  warnings: payload.warnings.length > 0 ? payload.warnings : undefined,
                  error: null,
                });
              }
            },
          }
        )) as Result<FalImageOutput>;

        if (enqueuedRequestId) {
          this.activeJobs.delete(enqueuedRequestId);
        }

        const data = result.data ?? {};
        const images = Array.isArray(data.images) ? data.images : [];
        const nsfwFlags = Array.isArray(data.has_nsfw_concepts) ? data.has_nsfw_concepts : [];

        const artifacts: MappedMediaResult[] = images
          .map((img, idx) => {
            if (!img?.url) return null;
            const format = inferFormat(img.content_type, payload.resolvedFormat);
            const item: MappedMediaResult = {
              id: `${result.requestId}_img_${idx}`,
              type: 'image',
              status: 'completed',
              url: img.url,
              title:
                spec.mode === 'image-edit'
                  ? `${spec.name} Edit`
                  : `${spec.name} Image`,
              prompt: request.prompt.trim(),
              model: payload.modelId,
              width: typeof img.width === 'number' ? img.width : undefined,
              height: typeof img.height === 'number' ? img.height : undefined,
              format,
              createdAt: new Date().toISOString(),
            };
            return item;
          })
          .filter((item): item is MappedMediaResult => item !== null);

        if (artifacts.length === 0 && attemptIdx < candidateModels.length - 1) {
          lastError = new Error(`${spec.name} returned no images.`);
          continue;
        }

        const flaggedCount = nsfwFlags.filter(Boolean).length;
        const warnings = [...payload.warnings];
        if (isFallback) {
          warnings.push(
            `Primary model (${MODEL_SPECS[candidateModels[0]].name}) was unavailable; generated with ${spec.name}.`
          );
        }
        if (flaggedCount > 0) {
          warnings.push(
            `${flaggedCount} output image${flaggedCount === 1 ? ' was' : 's were'} flagged by the safety checker.`
          );
        }

        activities.unshift({
          id: `act_done_${result.requestId}`,
          label: spec.mode === 'image-edit' ? 'Edit completed' : 'Generation completed',
          detail: `Received ${artifacts.length} image${artifacts.length === 1 ? '' : 's'} from ${spec.name}.`,
          status: 'done',
          timestamp: new Date().toISOString(),
        });

        const modelDescription =
          typeof data.description === 'string' && data.description.trim()
            ? `\n\n${data.description.trim()}`
            : '';

        const finalSnapshot: StandardModelSnapshot = {
          requestId: result.requestId,
          mode: 'standard',
          status: 'completed',
          modelUsed: payload.modelId,
          selectionReason: isFallback
            ? `Fallback to ${spec.name} after primary model error.`
            : selectionReason,
          outputText:
            artifacts.length > 0
              ? `${spec.mode === 'image-edit' ? 'Edited' : 'Generated'} ${artifacts.length} image${artifacts.length === 1 ? '' : 's'} with ${spec.name}.${modelDescription}`
              : `Completed ${spec.name} request, but no image was returned.`,
          artifacts,
          activities: activities.slice(0, 10),
          warnings: warnings.length > 0 ? warnings : undefined,
          error: null,
        };

        onSnapshot(finalSnapshot);
        return finalSnapshot;
      } catch (err) {
        lastError = err;
        if (signal?.aborted) {
          throw err;
        }
        // Do not fall back on invalid FAL_KEY (401) or validation errors (400)
        if (err instanceof ModelValidationError || err instanceof AppConfigError) {
          throw err;
        }
        if (err instanceof ApiError && err.status === 401) {
          throw err;
        }
        const hasMoreFallbacks = attemptIdx < candidateModels.length - 1;
        if (!hasMoreFallbacks) {
          throw err;
        }
        const formatted = formatApiError(err, 'Model request failed.');
        console.warn(
          `[FalModelService] ${payload.modelId} failed (${formatted.code}: ${formatted.message}); trying fallback model.`
        );
      } finally {
        signal?.removeEventListener('abort', onAbort);
        if (enqueuedRequestId) {
          this.activeJobs.delete(enqueuedRequestId);
        }
      }
    }

    throw lastError ?? new Error('Image generation failed across all available models.');
  }
}

export const falModelService = new FalModelService();
