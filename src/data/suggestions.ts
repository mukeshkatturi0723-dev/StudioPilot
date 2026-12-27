import type { ModelOption, PromptSuggestion } from '../types/studio';

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'auto',
    name: 'Auto Smart Route',
    provider: 'StudioPilot',
    category: 'auto',
    costTier: 'auto',
    maxReferenceImages: 14,
    supportsResolution: true,
    supportsThinkingLevel: true,
    supportsWebSearch: true,
    supportsQualityTier: true,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3', '21:9'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    description: 'StudioPilot selects the most suitable model for your creative request.',
    creditNote: 'Balances quality and efficiency automatically.',
  },
  {
    id: 'fal-ai/flux/schnell',
    name: 'FLUX Schnell',
    provider: 'Black Forest Labs',
    category: 'text-to-image',
    costTier: 'low',
    maxReferenceImages: 0,
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    supportedAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3'],
    supportedOutputFormats: ['jpeg', 'png'],
    description: 'Fast, lightweight generation ideal for quick concepts and drafts.',
    creditNote: 'Lowest usage cost.',
  },
  {
    id: 'fal-ai/flux/dev',
    name: 'FLUX Dev',
    provider: 'Black Forest Labs',
    category: 'text-to-image',
    costTier: 'medium',
    maxReferenceImages: 0,
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    supportedAspectRatios: ['1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3'],
    supportedOutputFormats: ['jpeg', 'png'],
    description: 'Detailed photorealistic and editorial visuals with rich lighting.',
    creditNote: 'Balanced quality and speed.',
  },
  {
    id: 'google/nano-banana-2.1',
    name: 'Nano Banana 2.1',
    provider: 'Google',
    category: 'text-to-image',
    costTier: 'medium',
    maxReferenceImages: 0,
    supportsResolution: true,
    supportsThinkingLevel: true,
    supportsWebSearch: true,
    supportsQualityTier: false,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3', '21:9'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    description: 'Thoughtful composition with optional web grounding and high resolution.',
    creditNote: 'Supports 1K, 2K, and 4K outputs.',
  },
  {
    id: 'openai/gpt-image-2',
    name: 'GPT Image 2',
    provider: 'OpenAI',
    category: 'text-to-image',
    costTier: 'high',
    maxReferenceImages: 0,
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    description: 'Strong text accuracy, poster layout, and commercial product visuals.',
    creditNote: 'Defaults to medium quality.',
  },
  {
    id: 'google/nano-banana-2.1/edit',
    name: 'Nano Banana 2.1 Edit',
    provider: 'Google',
    category: 'image-edit',
    costTier: 'medium',
    maxReferenceImages: 14,
    supportsResolution: true,
    supportsThinkingLevel: true,
    supportsWebSearch: true,
    supportsQualityTier: false,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3', '21:9'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    description: 'Natural-language editing with single or multiple reference images.',
    creditNote: 'Up to 14 references supported.',
  },
  {
    id: 'openai/gpt-image-2/edit',
    name: 'GPT Image 2 Edit',
    provider: 'OpenAI',
    category: 'image-edit',
    costTier: 'high',
    maxReferenceImages: 16,
    supportsResolution: false,
    supportsThinkingLevel: false,
    supportsWebSearch: false,
    supportsQualityTier: true,
    supportedAspectRatios: ['auto', '1:1', '16:9', '9:16', '4:3', '3:4', '4:5', '3:2', '2:3'],
    supportedOutputFormats: ['png', 'jpeg', 'webp'],
    description: 'Precision edits, text changes, and careful subject preservation.',
    creditNote: 'Preserves source framing by default.',
  },
];

export function getFriendlyModelName(modelId?: string): string {
  if (!modelId || modelId === 'auto') return 'Auto Smart Route';
  const found = MODEL_OPTIONS.find((m) => m.id === modelId);
  if (found) return found.name;
  // Fallback humanization without leaking raw path prefixes
  if (modelId.includes('nano-banana-2.1/edit')) return 'Nano Banana 2.1 Edit';
  if (modelId.includes('nano-banana-2.1')) return 'Nano Banana 2.1';
  if (modelId.includes('gpt-image-2/edit')) return 'GPT Image 2 Edit';
  if (modelId.includes('gpt-image-2')) return 'GPT Image 2';
  if (modelId.includes('flux/schnell')) return 'FLUX Schnell';
  if (modelId.includes('flux/dev')) return 'FLUX Dev';
  return 'StudioPilot Model';
}

export const CREATIVE_SUGGESTIONS: PromptSuggestion[] = [
  {
    id: 'sug-product',
    category: 'Product Photography',
    title: 'Luxury Skincare Campaign',
    prompt:
      'Minimalist studio product photography of a frosted amber glass serum bottle resting on wet black volcanic stone, soft rim lighting, delicate water droplets, shallow depth of field, editorial luxury aesthetic.',
    recommendedModel: 'fal-ai/flux/dev',
    aspectRatio: '4:5',
  },
  {
    id: 'sug-poster',
    category: 'Typography & Ad',
    title: 'Coffee Brand Launch Poster',
    prompt:
      'Clean modern commercial product poster for a specialty coffee bag labeled "SUMMIT ROAST" on warm travertine stone with soft morning window shadows, crisp sans-serif headline at top: "ALTITUDE BREWED".',
    recommendedModel: 'openai/gpt-image-2',
    aspectRatio: '4:5',
  },
];
