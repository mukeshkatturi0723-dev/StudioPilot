import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Loader2,
  Plus,
  Sparkles,
  Square,
  Wand2,
  X,
} from 'lucide-react';
import { getFriendlyModelName, MODEL_OPTIONS } from '../../data/suggestions';
import { useStudio } from '../../state/StudioContext';
import type {
  AspectRatioOption,
  GenerationSettings,
  OutputFormatOption,
  QualityTier,
  ResolutionTier,
  ThinkingLevel,
} from '../../types/studio';
import { AttachmentPreview } from '../workspace/AttachmentPreview';

const ROTATING_PLACEHOLDERS = [
  'A peaceful wooden boat on a misty mountain lake at dawn...',
  'A cinematic winter cabin glowing softly among pine trees...',
  'A luxury Diwali greeting poster with brass diyas on indigo silk...',
  'A traditional Kerala hut beside calm rain-filled backwaters...',
  'A colourful Holi celebration poster with organic gulal powder...',
  'Minimalist product photography of an amber glass perfume bottle...',
  'A warm Makara Sankranti sunrise poster with kites and rangoli...',
  'A serene desert landscape at golden hour with soft sand dunes...',
  'A classic coastal sunset over Vizag RK Beach, cinematic photography...',
  'Futuristic organic architecture beside a calm reflective pool...',
  'A refined Ugadi greeting with mango leaf toran and brass kalash...',
  'A cinematic natural-light editorial portrait in a quiet studio...',
];

const ALL_RATIOS: AspectRatioOption[] = [
  'auto',
  '1:1',
  '4:5',
  '3:4',
  '4:3',
  '3:2',
  '2:3',
  '16:9',
  '9:16',
  '21:9',
];

const RESOLUTIONS: ResolutionTier[] = ['1K', '2K', '4K'];
const THINKING_LEVELS: ThinkingLevel[] = ['minimal', 'medium', 'high'];

const T2I_MODELS = MODEL_OPTIONS.filter((m) => m.category === 'text-to-image');
const EDIT_MODELS = MODEL_OPTIONS.filter((m) => m.category === 'image-edit');

function AspectRatioFrame({ ratio }: { ratio: AspectRatioOption }) {
  const dims: Record<AspectRatioOption, [number, number]> = {
    auto: [11, 11],
    '1:1': [10, 10],
    '4:5': [9, 11],
    '3:4': [9, 12],
    '4:3': [12, 9],
    '3:2': [12, 8],
    '2:3': [8, 12],
    '16:9': [13, 7],
    '9:16': [7, 13],
    '21:9': [14, 6],
  };
  const [w, h] = dims[ratio] ?? [10, 10];
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-[2px] border border-current opacity-80"
      style={{ width: `${w}px`, height: `${h}px` }}
    />
  );
}

export function ChatComposer({ embedded = false }: { embedded?: boolean } = {}) {
  const {
    composerInput,
    setComposerInput,
    pendingAttachments,
    addAttachments,
    removeAttachment,
    editSourceImage,
    clearEditSourceImage,
    sendMessage,
    cancelActiveRequest,
    isSending,
    isEnhancingPrompt,
    enhanceComposerPrompt,
    generationMode,
    selectedModel,
    setSelectedModel,
    settings,
    updateSettings,
    preferences,
    saveCurrentAsDefaults,
  } = useStudio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);
  const ratioMenuRef = useRef<HTMLDivElement | null>(null);

  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [ratioMenuOpen, setRatioMenuOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(() =>
    Math.floor(Math.random() * ROTATING_PLACEHOLDERS.length)
  );

  // Rotate random prompt inspiration inside the prompt textarea placeholder
  useEffect(() => {
    if (composerInput.length > 0 || pendingAttachments.length > 0 || editSourceImage) {
      return;
    }
    const timer = window.setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % ROTATING_PLACEHOLDERS.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [composerInput, pendingAttachments.length, editSourceImage]);

  const currentModel =
    MODEL_OPTIONS.find((m) => m.id === selectedModel) ?? MODEL_OPTIONS[0];

  const isUploading = pendingAttachments.some((a) => a.uploadStatus === 'uploading');
  const hasUploadError = pendingAttachments.some((a) => a.uploadStatus === 'error');
  const hasReferences = pendingAttachments.length > 0 || Boolean(editSourceImage);

  const t2iWithRefsWarning =
    generationMode === 'standard' &&
    hasReferences &&
    currentModel.category === 'text-to-image';
  const editWithoutRefsWarning =
    generationMode === 'standard' &&
    !hasReferences &&
    currentModel.category === 'image-edit';

  const canSend =
    (composerInput.trim().length > 0 || hasReferences) &&
    !isSending &&
    !isUploading &&
    !hasUploadError;

  const differsFromDefault =
    selectedModel !== preferences.defaultModel ||
    settings.aspectRatio !== preferences.defaultAspectRatio ||
    settings.quality !== preferences.defaultQuality ||
    settings.resolution !== preferences.defaultResolution;

  // Auto-grow textarea height smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [composerInput]);

  // Close dropdown menus on outside click
  useEffect(() => {
    if (!modelMenuOpen && !ratioMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (modelMenuOpen && modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
      if (ratioMenuOpen && ratioMenuRef.current && !ratioMenuRef.current.contains(e.target as Node)) {
        setRatioMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClick);
    return () => window.removeEventListener('mousedown', handleClick);
  }, [modelMenuOpen, ratioMenuOpen]);

  const handleSelectModel = (modelId: string) => {
    setSelectedModel(modelId);
    setModelMenuOpen(false);
    const next = MODEL_OPTIONS.find((m) => m.id === modelId);
    if (!next) return;
    const patch: Partial<GenerationSettings> = {};
    if (!next.supportedOutputFormats.includes(settings.outputFormat)) {
      patch.outputFormat = next.supportedOutputFormats[0];
    }
    if (!next.supportedAspectRatios.includes(settings.aspectRatio)) {
      patch.aspectRatio = next.supportedAspectRatios[0];
    }
    if (Object.keys(patch).length > 0) {
      updateSettings(patch);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        void sendMessage();
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void addAttachments(e.target.files);
      e.target.value = '';
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData.items);
    const imageFiles = items
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));
    if (imageFiles.length > 0) {
      e.preventDefault();
      void addAttachments(imageFiles);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void addAttachments(e.dataTransfer.files);
    }
  };

  const hasAdvancedControls =
    currentModel.supportsResolution ||
    currentModel.supportsQualityTier ||
    currentModel.supportsThinkingLevel ||
    currentModel.supportsWebSearch ||
    currentModel.supportedOutputFormats.length > 1;

  return (
    <div className={embedded ? 'w-full' : 'shrink-0 px-4 pb-3 pt-1.5 sm:px-8 sm:pb-4'}>
      <div
        className={embedded ? 'w-full' : 'mx-auto max-w-4xl'}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <div
          className="sp-glass rounded-2xl border transition-all"
          style={{
            borderColor: isDragging
              ? 'var(--sp-accent)'
              : 'var(--sp-border-strong)',
            boxShadow: 'var(--sp-shadow-sm)',
          }}
        >
          {/* Attachment / Edit context strip */}
          {(pendingAttachments.length > 0 || editSourceImage) && (
            <div
              className="space-y-2 border-b px-4 pb-3 pt-3"
              style={{ borderColor: 'var(--sp-border)' }}
            >
              {editSourceImage && (
                <div
                  className="inline-flex items-center gap-2 rounded-lg py-1 pl-1.5 pr-2 text-xs"
                  style={{
                    backgroundColor: 'var(--sp-accent-soft)',
                    color: 'var(--sp-text)',
                  }}
                >
                  {editSourceImage.url && (
                    <img
                      src={editSourceImage.url}
                      alt={editSourceImage.title}
                      className="h-6 w-6 rounded object-cover"
                    />
                  )}
                  <Wand2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sp-accent)' }} />
                  <span className="max-w-[220px] truncate font-medium">
                    Editing: {editSourceImage.title}
                  </span>
                  <button
                    type="button"
                    onClick={clearEditSourceImage}
                    aria-label="Cancel editing"
                    className="sp-hover ml-0.5 rounded p-0.5"
                    style={{ color: 'var(--sp-text-muted)' }}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}

              {pendingAttachments.length > 0 && (
                <AttachmentPreview
                  attachments={pendingAttachments}
                  onRemove={removeAttachment}
                />
              )}

              {hasUploadError && (
                <p className="text-xs" style={{ color: 'var(--sp-danger)' }}>
                  One or more images failed to upload. Please remove or retry before generating.
                </p>
              )}

              {t2iWithRefsWarning && (
                <p className="text-xs" style={{ color: 'var(--sp-warning)' }}>
                  {currentModel.name} creates new images only. Choose Auto Smart Route or an Edit model to transform reference images.
                </p>
              )}
            </div>
          )}

          {editWithoutRefsWarning && (
            <p
              className="mx-4 mt-3 rounded-lg px-3 py-1.5 text-xs"
              style={{
                backgroundColor: 'var(--sp-warning-soft)',
                color: 'var(--sp-warning)',
              }}
            >
              {currentModel.name} needs a reference image. Attach one with + or choose Edit on a previous image.
            </p>
          )}

          {/* Main Input */}
          <div className="px-3.5 pb-1 pt-2.5 sm:px-4 sm:pt-3">
            <textarea
              ref={textareaRef}
              rows={1}
              value={composerInput}
              onChange={(e) => setComposerInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={
                hasReferences
                  ? 'Describe the changes you want to make...'
                  : ROTATING_PLACEHOLDERS[placeholderIndex]
              }
              aria-label="Prompt composer"
              className="max-h-36 min-h-[38px] w-full resize-none bg-transparent text-sm leading-relaxed focus:outline-none sm:text-[15px]"
              style={{
                color: 'var(--sp-text)',
              }}
            />
          </div>

          {/* Expandable Advanced Settings Panel */}
          {advancedOpen && hasAdvancedControls && (
            <div
              className="animate-fade-in border-t px-4 py-3.5"
              style={{
                borderColor: 'var(--sp-border)',
                backgroundColor: 'var(--sp-surface)',
              }}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {currentModel.supportsQualityTier && (
                  <label className="space-y-1.5">
                    <span
                      className="block text-[11px] font-medium"
                      style={{ color: 'var(--sp-text-secondary)' }}
                    >
                      Image quality
                    </span>
                    <select
                      value={settings.quality}
                      onChange={(e) =>
                        updateSettings({ quality: e.target.value as QualityTier })
                      }
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                      style={{
                        backgroundColor: 'var(--sp-elevated)',
                        borderColor: 'var(--sp-border)',
                        color: 'var(--sp-text)',
                      }}
                    >
                      <option value="draft">Draft — Fast & light</option>
                      <option value="standard">Standard — Balanced</option>
                      <option value="high">High — Fine detail</option>
                    </select>
                  </label>
                )}

                {currentModel.supportsResolution && (
                  <label className="space-y-1.5">
                    <span
                      className="block text-[11px] font-medium"
                      style={{ color: 'var(--sp-text-secondary)' }}
                    >
                      Resolution
                    </span>
                    <select
                      value={settings.resolution}
                      onChange={(e) =>
                        updateSettings({ resolution: e.target.value as ResolutionTier })
                      }
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                      style={{
                        backgroundColor: 'var(--sp-elevated)',
                        borderColor: 'var(--sp-border)',
                        color: 'var(--sp-text)',
                      }}
                    >
                      {RESOLUTIONS.map((res) => (
                        <option key={res} value={res}>
                          {res}{res === '1K' ? ' — Standard' : res === '2K' ? ' — Crisp' : ' — Ultra'}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {currentModel.supportsThinkingLevel && (
                  <label className="space-y-1.5">
                    <span
                      className="block text-[11px] font-medium"
                      style={{ color: 'var(--sp-text-secondary)' }}
                    >
                      Thinking level
                    </span>
                    <select
                      value={settings.thinkingLevel}
                      onChange={(e) =>
                        updateSettings({
                          thinkingLevel: e.target.value as ThinkingLevel,
                        })
                      }
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                      style={{
                        backgroundColor: 'var(--sp-elevated)',
                        borderColor: 'var(--sp-border)',
                        color: 'var(--sp-text)',
                      }}
                    >
                      {THINKING_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl === 'minimal'
                            ? 'Minimal — Quick'
                            : lvl === 'medium'
                              ? 'Medium — Balanced'
                              : 'High — Careful layout'}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="space-y-1.5">
                  <span
                    className="block text-[11px] font-medium"
                    style={{ color: 'var(--sp-text-secondary)' }}
                  >
                    File format
                  </span>
                  <select
                    value={settings.outputFormat}
                    onChange={(e) =>
                      updateSettings({
                        outputFormat: e.target.value as OutputFormatOption,
                      })
                    }
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                    style={{
                      backgroundColor: 'var(--sp-elevated)',
                      borderColor: 'var(--sp-border)',
                      color: 'var(--sp-text)',
                    }}
                  >
                    {currentModel.supportedOutputFormats.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </label>

                {currentModel.supportsWebSearch && (
                  <div className="flex items-end">
                    <label
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg border px-3 py-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--sp-elevated)',
                        borderColor: 'var(--sp-border)',
                        color: 'var(--sp-text)',
                      }}
                      title="Allows compatible models to check current real-world references online."
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Globe className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
                        Web search
                      </span>
                      <input
                        type="checkbox"
                        checked={settings.enableWebSearch}
                        onChange={(e) =>
                          updateSettings({ enableWebSearch: e.target.checked })
                        }
                        className="h-3.5 w-3.5"
                        style={{ accentColor: 'var(--sp-accent)' }}
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span style={{ color: 'var(--sp-text-muted)' }}>
                  {currentModel.id === 'auto'
                    ? 'StudioPilot selects the most suitable model for your creative request.'
                    : `Showing options supported by ${currentModel.name}.`}
                </span>
                {differsFromDefault && (
                  <button
                    type="button"
                    onClick={saveCurrentAsDefaults}
                    className="font-medium transition-opacity hover:opacity-80"
                    style={{ color: 'var(--sp-accent)' }}
                  >
                    Save as default
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Bottom Control Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-2">
            <div className="flex flex-wrap items-center gap-1">
              {/* Integrated Attachment (+) */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                data-tour="composer-attach"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach reference image"
                title="Attach reference image"
                className="sp-hover flex h-8 w-8 items-center justify-center rounded-lg transition-colors"
                style={{ color: 'var(--sp-text-secondary)' }}
              >
                <Plus className="h-4 w-4" />
              </button>

              {/* Model selector dropdown */}
              <div ref={modelMenuRef} className="relative">
                <button
                  type="button"
                  data-tour="composer-model"
                  onClick={() => {
                    setRatioMenuOpen(false);
                    setModelMenuOpen(!modelMenuOpen);
                  }}
                  aria-haspopup="listbox"
                  aria-expanded={modelMenuOpen}
                  className="sp-hover inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors"
                  style={{ color: 'var(--sp-text-secondary)' }}
                >
                  <span>{getFriendlyModelName(selectedModel)}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                </button>

                {modelMenuOpen && (
                  <div
                    role="listbox"
                    className="animate-fade-in absolute bottom-10 left-0 z-50 w-72 overflow-hidden rounded-xl border py-1.5"
                    style={{
                      backgroundColor: 'var(--sp-elevated)',
                      borderColor: 'var(--sp-border-strong)',
                      boxShadow: 'var(--sp-shadow-lg)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectModel('auto')}
                      className="sp-hover flex w-full items-start justify-between gap-2 px-3 py-2 text-left"
                    >
                      <div>
                        <div className="text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
                          Auto Smart Route
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug" style={{ color: 'var(--sp-text-muted)' }}>
                          StudioPilot selects the most suitable model for your creative request.
                        </p>
                      </div>
                      {selectedModel === 'auto' && (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sp-accent)' }} />
                      )}
                    </button>

                    <div
                      className="my-1 border-t px-3 pb-1 pt-2 text-[10px] font-medium tracking-wider uppercase"
                      style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text-muted)' }}
                    >
                      Create Images
                    </div>
                    {T2I_MODELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectModel(m.id)}
                        className="sp-hover flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left"
                      >
                        <div>
                          <div className="text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
                            {m.name}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                            {m.provider}
                          </div>
                        </div>
                        {selectedModel === m.id && (
                          <Check className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sp-accent)' }} />
                        )}
                      </button>
                    ))}

                    <div
                      className="my-1 border-t px-3 pb-1 pt-2 text-[10px] font-medium tracking-wider uppercase"
                      style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text-muted)' }}
                    >
                      Edit Images
                    </div>
                    {EDIT_MODELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectModel(m.id)}
                        className="sp-hover flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left"
                      >
                        <div>
                          <div className="text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
                            {m.name}
                          </div>
                          <div className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                            {m.provider}
                          </div>
                        </div>
                        {selectedModel === m.id && (
                          <Check className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sp-accent)' }} />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Aspect ratio dropdown */}
              <div ref={ratioMenuRef} className="relative">
                <button
                  type="button"
                  data-tour="composer-ratio"
                  onClick={() => {
                    setModelMenuOpen(false);
                    setRatioMenuOpen(!ratioMenuOpen);
                  }}
                  aria-haspopup="listbox"
                  aria-expanded={ratioMenuOpen}
                  className="sp-hover inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors"
                  style={{ color: 'var(--sp-text-secondary)' }}
                >
                  <AspectRatioFrame ratio={settings.aspectRatio} />
                  <span>{settings.aspectRatio === 'auto' ? 'Auto' : settings.aspectRatio}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                </button>

                {ratioMenuOpen && (
                  <div
                    role="listbox"
                    className="animate-fade-in absolute bottom-10 left-0 z-50 w-36 overflow-hidden rounded-xl border py-1"
                    style={{
                      backgroundColor: 'var(--sp-elevated)',
                      borderColor: 'var(--sp-border-strong)',
                      boxShadow: 'var(--sp-shadow-lg)',
                    }}
                  >
                    {ALL_RATIOS.filter((ratio) =>
                      currentModel.supportedAspectRatios.includes(ratio)
                    ).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => {
                          updateSettings({ aspectRatio: ratio });
                          setRatioMenuOpen(false);
                        }}
                        className="sp-hover flex w-full items-center justify-between px-3 py-1.5 text-left text-xs"
                        style={{ color: 'var(--sp-text)' }}
                      >
                        <span className="inline-flex items-center gap-2">
                          <AspectRatioFrame ratio={ratio} />
                          <span>{ratio === 'auto' ? 'Auto' : ratio}</span>
                        </span>
                        {settings.aspectRatio === ratio && (
                          <Check className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Advanced settings toggle arrow */}
              {hasAdvancedControls && (
                <button
                  type="button"
                  data-tour="composer-advanced"
                  onClick={() => setAdvancedOpen(!advancedOpen)}
                  aria-expanded={advancedOpen}
                  aria-label="Toggle advanced settings"
                  title="Advanced settings"
                  className="sp-hover inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs transition-colors"
                  style={{
                    color: advancedOpen ? 'var(--sp-accent)' : 'var(--sp-text-muted)',
                  }}
                >
                  <span className="hidden sm:inline">Options</span>
                  {advancedOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronUp className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            {/* Inbuilt Prompt Generator + Generate / Stop button */}
            <div className="flex items-center gap-1.5">
              {!isSending && composerInput.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => void enhanceComposerPrompt()}
                  disabled={isEnhancingPrompt}
                  aria-label="Enhance prompt"
                  title="Inbuilt Prompt Generator — turn your words into a detailed studio prompt"
                  className="sp-hover inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:opacity-50"
                  style={{
                    borderColor: 'var(--sp-border-strong)',
                    backgroundColor: 'var(--sp-surface)',
                    color: 'var(--sp-accent)',
                  }}
                >
                  {isEnhancingPrompt ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {isEnhancingPrompt ? 'Enhancing...' : 'Enhance'}
                  </span>
                </button>
              )}

              {isSending ? (
                <button
                  type="button"
                  onClick={() => void cancelActiveRequest()}
                  aria-label="Stop generation"
                  title="Stop generation"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--sp-danger-soft)',
                    color: 'var(--sp-danger)',
                  }}
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-tour="composer-generate"
                  onClick={() => void sendMessage()}
                  disabled={!canSend}
                  aria-label="Generate"
                  className="sp-accent-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <span>Generate</span>
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
