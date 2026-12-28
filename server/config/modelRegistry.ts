export const AUTHORIZED_TEXT_TO_IMAGE_MODELS = [
  'fal-ai/flux/schnell',
  'fal-ai/flux/dev',
  'google/nano-banana-2.1',
  'openai/gpt-image-2',
] as const;

export const AUTHORIZED_EDIT_MODELS = [
  'google/nano-banana-2.1/edit',
  'openai/gpt-image-2/edit',
] as const;

export const AUTHORIZED_MODELS = [
  ...AUTHORIZED_TEXT_TO_IMAGE_MODELS,
  ...AUTHORIZED_EDIT_MODELS,
] as const;

export type AuthorizedTextToImageModelId =
  (typeof AUTHORIZED_TEXT_TO_IMAGE_MODELS)[number];
export type AuthorizedEditModelId = (typeof AUTHORIZED_EDIT_MODELS)[number];
export type AuthorizedModelId = (typeof AUTHORIZED_MODELS)[number];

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

export interface AuthorizedModelSpec {
  id: AuthorizedModelId;
  name: string;
  provider: 'Black Forest Labs' | 'Google' | 'OpenAI';
  mode: 'text-to-image' | 'image-edit';
  description: string;
  costTier: 'low' | 'medium' | 'high';
  maxReferenceImages: number;
  supportedAspectRatios: AspectRatioOption[];
  supportedOutputFormats: OutputFormatOption[];
  supportsResolution: boolean;
  supportedResolutions?: ResolutionTier[];
  supportsThinkingLevel: boolean;
  supportedThinkingLevels?: ThinkingLevel[];
  supportsWebSearch: boolean;
  supportsQualityTier: boolean;
  defaultOutputFormat: OutputFormatOption;
  creditNote: string;
}

export const MODEL_SPECS: Record<AuthorizedModelId, AuthorizedModelSpec> = {
  'fal-ai/flux/schnell': {
    id: 'fal-ai/flux/schnell',
    name: 'FLUX.1 [schnell]',
    provider: 'Black Forest Labs',
    mode: 'text-to-image',
    description: 'Ultra-fast, lowest-cost text-to-image for rapid ideation and drafts.',
    costTier: 'low',
    maxReferenceImages: 0,
    supportedAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3'],
    supportedOutputFormats: ['jpeg', 'png'],
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    defaultOutputFormat: 'jpeg',
    creditNote: '1–4 steps (distilled); lowest credit usage.',
  },
  'fal-ai/flux/dev': {
    id: 'fal-ai/flux/dev',
    name: 'FLUX.1 [dev]',
    provider: 'Black Forest Labs',
    mode: 'text-to-image',
    description: 'High-detail photorealistic and editorial generation with strong lighting.',
    costTier: 'medium',
    maxReferenceImages: 0,
    supportedAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3'],
    supportedOutputFormats: ['jpeg', 'png'],
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    defaultOutputFormat: 'jpeg',
    creditNote: 'Balanced 16–28 steps at CFG 3.5.',
  },
  'google/nano-banana-2.1': {
    id: 'google/nano-banana-2.1',
    name: 'Nano Banana 2.1',
    provider: 'Google',
    mode: 'text-to-image',
    description: 'Reasoning-capable image generation with optional live web grounding and up to 4K.',
    costTier: 'medium',
    maxReferenceImages: 0,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3', '21:9'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    supportsResolution: true,
    supportedResolutions: ['1K', '2K', '4K'],
    supportsThinkingLevel: true,
    supportedThinkingLevels: ['minimal', 'medium', 'high'],
    supportsWebSearch: true,
    supportsQualityTier: false,
    defaultOutputFormat: 'png',
    creditNote: 'Token-billed; defaults to 1K & medium thinking to conserve credits.',
  },
  'openai/gpt-image-2': {
    id: 'openai/gpt-image-2',
    name: 'GPT Image 2',
    provider: 'OpenAI',
    mode: 'text-to-image',
    description: 'High-precision prompt adherence, typography, posters, and product visuals.',
    costTier: 'high',
    maxReferenceImages: 0,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    defaultOutputFormat: 'png',
    creditNote: 'Defaults to medium quality instead of high to conserve credits.',
  },
  'google/nano-banana-2.1/edit': {
    id: 'google/nano-banana-2.1/edit',
    name: 'Nano Banana 2.1 Edit',
    provider: 'Google',
    mode: 'image-edit',
    description: 'Multi-reference image editing (up to 14 images) with optional web grounding.',
    costTier: 'medium',
    maxReferenceImages: 14,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3', '21:9'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    supportsResolution: true,
    supportedResolutions: ['1K', '2K', '4K'],
    supportsThinkingLevel: true,
    supportedThinkingLevels: ['minimal', 'medium', 'high'],
    supportsWebSearch: true,
    supportsQualityTier: false,
    defaultOutputFormat: 'png',
    creditNote: 'Token-billed; defaults to 1K & medium thinking to conserve credits.',
  },
  'openai/gpt-image-2/edit': {
    id: 'openai/gpt-image-2/edit',
    name: 'GPT Image 2 Edit',
    provider: 'OpenAI',
    mode: 'image-edit',
    description: 'Precision instruction-based editing, text replacement, and subject preservation.',
    costTier: 'high',
    maxReferenceImages: 16,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    defaultOutputFormat: 'png',
    creditNote: 'Defaults to auto size & medium quality to preserve input and conserve credits.',
  },
};

export const AUTHORIZED_MODEL_LIST: AuthorizedModelSpec[] = AUTHORIZED_MODELS.map(
  (id) => MODEL_SPECS[id]
);

export const ALLOWED_ASPECT_RATIOS = new Set<AspectRatioOption>([
  'auto',
  '1:1',
  '16:9',
  '9:16',
  '4:3',
  '3:4',
  '4:5',
  '3:2',
  '2:3',
  '21:9',
]);

export const ALLOWED_QUALITY_TIERS = new Set<QualityTier>(['draft', 'standard', 'high']);
export const ALLOWED_OUTPUT_FORMATS = new Set<OutputFormatOption>(['png', 'jpeg', 'webp']);
export const ALLOWED_RESOLUTIONS = new Set<ResolutionTier>(['1K', '2K', '4K']);
export const ALLOWED_THINKING_LEVELS = new Set<ThinkingLevel>(['minimal', 'medium', 'high']);

export function isAuthorizedModelId(id: string): id is AuthorizedModelId {
  return (AUTHORIZED_MODELS as readonly string[]).includes(id);
}

export function isEditModelId(id: AuthorizedModelId): id is AuthorizedEditModelId {
  return MODEL_SPECS[id].mode === 'image-edit';
}

export interface NormalizedModelSettings {
  aspectRatio: AspectRatioOption;
  quality: QualityTier;
  outputFormat: OutputFormatOption;
  resolution: ResolutionTier;
  thinkingLevel: ThinkingLevel;
  enableWebSearch: boolean;
  numImages: number;
  seed?: number;
}

export class ModelValidationError extends Error {
  public readonly statusCode = 400;
  public readonly code = 'INVALID_MODEL_REQUEST';

  constructor(message: string) {
    super(message);
    this.name = 'ModelValidationError';
  }
}

export function normalizeSettings(raw: unknown): NormalizedModelSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const aspectRatio =
    typeof input.aspectRatio === 'string' &&
    ALLOWED_ASPECT_RATIOS.has(input.aspectRatio as AspectRatioOption)
      ? (input.aspectRatio as AspectRatioOption)
      : '16:9';

  const quality =
    typeof input.quality === 'string' &&
    ALLOWED_QUALITY_TIERS.has(input.quality as QualityTier)
      ? (input.quality as QualityTier)
      : 'standard';

  const outputFormat =
    typeof input.outputFormat === 'string' &&
    ALLOWED_OUTPUT_FORMATS.has(input.outputFormat as OutputFormatOption)
      ? (input.outputFormat as OutputFormatOption)
      : 'png';

  const resolution =
    typeof input.resolution === 'string' &&
    ALLOWED_RESOLUTIONS.has(input.resolution as ResolutionTier)
      ? (input.resolution as ResolutionTier)
      : '1K';

  const thinkingLevel =
    typeof input.thinkingLevel === 'string' &&
    ALLOWED_THINKING_LEVELS.has(input.thinkingLevel as ThinkingLevel)
      ? (input.thinkingLevel as ThinkingLevel)
      : 'high';

  const enableWebSearch = Boolean(input.enableWebSearch);

  let numImages = 1;
  if (typeof input.numImages === 'number' && Number.isFinite(input.numImages)) {
    numImages = Math.max(1, Math.min(4, Math.floor(input.numImages)));
  }

  let seed: number | undefined;
  if (typeof input.seed === 'number' && Number.isInteger(input.seed) && input.seed >= 0) {
    seed = input.seed;
  }

  return {
    aspectRatio,
    quality,
    outputFormat,
    resolution,
    thinkingLevel,
    enableWebSearch,
    numImages,
    seed,
  };
}

/**
 * Deterministic, transparent Auto model router using only the 6 authorized endpoints.
 */
export function selectAuthorizedModel(params: {
  prompt: string;
  hasReferences: boolean;
  referenceCount: number;
  settings: NormalizedModelSettings;
}): { modelId: AuthorizedModelId; reason: string } {
  const { prompt, hasReferences, referenceCount, settings } = params;
  const lower = prompt.toLowerCase();

  const wantsExactTextOrAd =
    /\b(text|typography|posters?|banners?|logos?|labels?|headlines?|flyers?|packaging|signs?|quotes?|captions?|magazine covers?|words?|invitations?|invites?|greetings?|cards?|announcements?|certificates?|menus?|advertisements?|ads?)\b/.test(
      lower
    );
  const wantsRealWorldGrounding =
    settings.enableWebSearch ||
    /\b(latest|current|today|2025|2026|weather|forecast|infographic|map|news)\b/.test(lower);
  const wantsHighDetail =
    /\b(photoreal|photorealistic|editorial|cinematic|studio shot|product shot|macro|architecture|portrait)\b/.test(
      lower
    );

  if (hasReferences) {
    if (referenceCount >= 2 || wantsRealWorldGrounding || settings.resolution !== '1K') {
      return {
        modelId: 'google/nano-banana-2.1/edit',
        reason:
          referenceCount >= 2
            ? `Auto-selected for multi-image editing (${referenceCount} references).`
            : 'Auto-selected for reasoning-guided editing with resolution/grounding support.',
      };
    }
    if (wantsExactTextOrAd) {
      return {
        modelId: 'openai/gpt-image-2/edit',
        reason: 'Auto-selected for precision instruction and text-accurate editing.',
      };
    }
    return {
      modelId: 'google/nano-banana-2.1/edit',
      reason: 'Auto-selected as the default credit-conscious reference editor.',
    };
  }

  if (wantsRealWorldGrounding || settings.resolution !== '1K' || settings.aspectRatio === '21:9') {
    return {
      modelId: 'google/nano-banana-2.1',
      reason: 'Auto-selected for web grounding, high-resolution, or ultrawide support.',
    };
  }

  if (wantsExactTextOrAd) {
    return {
      modelId: 'google/nano-banana-2.1',
      reason: 'Auto-selected for reasoning-guided typography, personalized text, and aesthetic poster layout.',
    };
  }

  if (settings.quality === 'draft') {
    return {
      modelId: 'fal-ai/flux/schnell',
      reason: 'Auto-selected for fast, low-cost draft generation.',
    };
  }

  if (settings.quality === 'high' || wantsHighDetail) {
    return {
      modelId: 'fal-ai/flux/dev',
      reason: 'Auto-selected for high-detail photorealistic and editorial output.',
    };
  }

  return {
    modelId: 'fal-ai/flux/schnell',
    reason: 'Auto-selected for fast, credit-conscious text-to-image generation.',
  };
}

export type FalImageSizeParam =
  | 'square_hd'
  | 'square'
  | 'portrait_4_3'
  | 'portrait_16_9'
  | 'landscape_4_3'
  | 'landscape_16_9'
  | 'auto'
  | { width: number; height: number };

/**
 * Exact dimensions for FLUX (`image_size`) and GPT Image 2 (`image_size`).
 * Custom objects are multiples of 16, ratio <= 3:1, total pixels between 655,360 and 8,294,400.
 */
function mapAspectRatioToImageSize(
  ratio: AspectRatioOption,
  allowAuto: boolean
): FalImageSizeParam {
  switch (ratio) {
    case 'auto':
      return allowAuto ? 'auto' : 'landscape_4_3';
    case '1:1':
      return 'square_hd';
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
      return { width: 720, height: 1280 };
    case '4:3':
      return 'landscape_4_3';
    case '3:4':
      return 'portrait_4_3';
    case '4:5':
      return { width: 896, height: 1120 };
    case '3:2':
      return { width: 1248, height: 832 };
    case '2:3':
      return { width: 832, height: 1248 };
    case '21:9':
      return { width: 1536, height: 656 };
    default:
      return allowAuto ? 'auto' : 'landscape_4_3';
  }
}

function mapQualityToSchnellSteps(quality: QualityTier): number {
  if (quality === 'draft') return 2;
  return 4; // FLUX.1 [schnell] is distilled for 1–4 steps
}

function mapQualityToDevSteps(quality: QualityTier): number {
  if (quality === 'draft') return 16;
  if (quality === 'standard') return 24;
  return 28; // Official default for FLUX.1 [dev]
}

function mapQualityToGptQuality(quality: QualityTier): 'low' | 'medium' | 'high' {
  if (quality === 'draft') return 'low';
  if (quality === 'high') return 'high';
  return 'medium'; // Credit-conscious default instead of "high"
}

export interface BuiltModelPayload {
  modelId: AuthorizedModelId;
  input: Record<string, unknown>;
  resolvedFormat: OutputFormatOption;
  warnings: string[];
}

/**
 * Resolves the target model (manual or auto) and constructs a validated,
 * model-specific payload matching the official fal.ai OpenAPI schema.
 */
export function buildAuthorizedModelPayload(params: {
  requestedModel?: string;
  autoMode?: boolean;
  prompt: string;
  settings: NormalizedModelSettings;
  imageUrls: string[];
}): { payload: BuiltModelPayload; selectionReason: string } {
  const prompt = params.prompt.trim();
  if (!prompt) {
    throw new ModelValidationError('A non-empty prompt is required.');
  }
  if (prompt.length > 4000) {
    throw new ModelValidationError('Prompt exceeds the maximum length of 4,000 characters.');
  }

  const hasReferences = params.imageUrls.length > 0;
  let modelId: AuthorizedModelId;
  let selectionReason: string;

  const isAuto =
    Boolean(params.autoMode) || !params.requestedModel || params.requestedModel === 'auto';

  if (isAuto) {
    const selected = selectAuthorizedModel({
      prompt,
      hasReferences,
      referenceCount: params.imageUrls.length,
      settings: params.settings,
    });
    modelId = selected.modelId;
    selectionReason = selected.reason;
  } else {
    if (!isAuthorizedModelId(params.requestedModel!)) {
      throw new ModelValidationError(
        `Model "${params.requestedModel}" is not authorized. Allowed models: ${AUTHORIZED_MODELS.join(', ')}.`
      );
    }
    modelId = params.requestedModel;
    selectionReason = `Manually selected ${MODEL_SPECS[modelId].name}.`;
  }

  const spec = MODEL_SPECS[modelId];

  if (spec.mode === 'image-edit' && !hasReferences) {
    throw new ModelValidationError(
      `${spec.name} (${modelId}) requires at least one reference image. Attach an image or click "Edit" on a generated image.`
    );
  }

  if (spec.mode === 'text-to-image' && hasReferences) {
    throw new ModelValidationError(
      `${spec.name} (${modelId}) is text-to-image only and cannot process reference images. Switch to Auto mode, google/nano-banana-2.1/edit, or openai/gpt-image-2/edit.`
    );
  }

  if (spec.mode === 'image-edit' && params.imageUrls.length > spec.maxReferenceImages) {
    throw new ModelValidationError(
      `${spec.name} supports at most ${spec.maxReferenceImages} reference images.`
    );
  }

  const warnings: string[] = [];
  let resolvedFormat: OutputFormatOption = params.settings.outputFormat;
  if (!spec.supportedOutputFormats.includes(resolvedFormat)) {
    warnings.push(
      `${spec.name} does not support ${resolvedFormat.toUpperCase()}; using ${spec.defaultOutputFormat.toUpperCase()}.`
    );
    resolvedFormat = spec.defaultOutputFormat;
  }

  let input: Record<string, unknown>;

  switch (modelId) {
    case 'fal-ai/flux/schnell': {
      const steps = mapQualityToSchnellSteps(params.settings.quality);
      if (params.settings.aspectRatio === 'auto') {
        warnings.push('FLUX.1 [schnell] does not support auto aspect ratio; using 4:3.');
      }
      if (params.settings.aspectRatio === '21:9') {
        warnings.push('21:9 mapped to nearest 16:9-safe custom canvas (1536×656).');
      }
      input = {
        prompt,
        image_size: mapAspectRatioToImageSize(params.settings.aspectRatio, false),
        num_inference_steps: steps,
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
        enable_safety_checker: true,
        ...(params.settings.seed !== undefined ? { seed: params.settings.seed } : {}),
      };
      break;
    }

    case 'fal-ai/flux/dev': {
      const steps = mapQualityToDevSteps(params.settings.quality);
      if (params.settings.aspectRatio === 'auto') {
        warnings.push('FLUX.1 [dev] does not support auto aspect ratio; using 4:3.');
      }
      input = {
        prompt,
        image_size: mapAspectRatioToImageSize(params.settings.aspectRatio, false),
        num_inference_steps: steps,
        guidance_scale: 3.5,
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
        enable_safety_checker: true,
        ...(params.settings.seed !== undefined ? { seed: params.settings.seed } : {}),
      };
      break;
    }

    case 'google/nano-banana-2.1': {
      input = {
        prompt,
        aspect_ratio: params.settings.aspectRatio,
        resolution: params.settings.resolution,
        thinking_level: params.settings.thinkingLevel,
        enable_web_search: params.settings.enableWebSearch,
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
        safety_tolerance: '4',
        ...(params.settings.seed !== undefined ? { seed: params.settings.seed } : {}),
      };
      break;
    }

    case 'google/nano-banana-2.1/edit': {
      input = {
        prompt,
        image_urls: params.imageUrls,
        aspect_ratio: params.settings.aspectRatio,
        resolution: params.settings.resolution,
        thinking_level: params.settings.thinkingLevel,
        enable_web_search: params.settings.enableWebSearch,
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
        safety_tolerance: '4',
        ...(params.settings.seed !== undefined ? { seed: params.settings.seed } : {}),
      };
      break;
    }

    case 'openai/gpt-image-2': {
      if (params.settings.aspectRatio === '21:9') {
        warnings.push('GPT Image 2 limits aspect ratio to 3:1; using 1536×656.');
      }
      input = {
        prompt,
        image_size: mapAspectRatioToImageSize(params.settings.aspectRatio, true),
        quality: mapQualityToGptQuality(params.settings.quality),
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
      };
      break;
    }

    case 'openai/gpt-image-2/edit': {
      const editImageSize =
        params.settings.aspectRatio === 'auto'
          ? 'auto'
          : mapAspectRatioToImageSize(params.settings.aspectRatio, true);
      input = {
        prompt,
        image_urls: params.imageUrls,
        image_size: editImageSize,
        quality: mapQualityToGptQuality(params.settings.quality),
        num_images: params.settings.numImages,
        output_format: resolvedFormat,
      };
      break;
    }
  }

  return {
    payload: {
      modelId,
      input,
      resolvedFormat,
      warnings,
    },
    selectionReason,
  };
}
