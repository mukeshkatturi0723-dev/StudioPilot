import { useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import type { CreativeTemplate } from '../../data/templates';
import { useStudio } from '../../state/StudioContext';
import type { AspectRatioOption } from '../../types/studio';
import { TemplateArtwork } from './TemplateArtwork';

interface TemplateCustomizerModalProps {
  template: CreativeTemplate;
  mode: 'customize' | 'own-way' | 'similar';
  onClose: () => void;
}

const STYLE_CHOICES = [
  'Keep original',
  'Minimalist Luxury',
  'Traditional Indian',
  'Modern Editorial',
  'Cinematic Lighting',
  'Warm & Cozy',
  'Clean Corporate',
];

const ASPECT_OPTIONS: AspectRatioOption[] = ['1:1', '4:5', '3:4', '16:9', '9:16', '3:2', '2:3'];

export function TemplateCustomizerModal({
  template,
  mode: initialMode,
  onClose,
}: TemplateCustomizerModalProps) {
  const { applyPromptTemplate, sendMessage, markTemplateUsed, showToast } = useStudio();
  const [mode, setMode] = useState<'customize' | 'own-way' | 'similar'>(initialMode);

  // Direct editable prompt right at the top — just like "Diwali poster for my cafe [Name]"
  const [editablePrompt, setEditablePrompt] = useState(() =>
    initialMode === 'similar'
      ? `${template.prompt} Create a fresh visual variation with distinct framing and lighting.`
      : template.prompt
  );
  const [customText, setCustomText] = useState('');
  const [colors, setColors] = useState('');
  const [style, setStyle] = useState(initialMode === 'similar' ? 'Modern Editorial' : 'Keep original');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>(template.aspectRatio);

  const switchMode = (nextMode: 'customize' | 'own-way' | 'similar') => {
    setMode(nextMode);
    if (nextMode === 'similar') {
      setEditablePrompt(
        `${template.prompt} Create a fresh visual variation with distinct framing and lighting.`
      );
      setStyle('Modern Editorial');
    } else {
      setEditablePrompt(template.prompt);
      setStyle('Keep original');
    }
  };

  const heading =
    mode === 'own-way'
      ? 'Create in Your Own Way'
      : mode === 'similar'
        ? 'Generate Similar'
        : 'Customize This Design';

  const buildFinalPrompt = () => {
    const parts: string[] = [editablePrompt.trim()];
    if (style !== 'Keep original') {
      parts.push(`Render in a ${style.toLowerCase()} style.`);
    }
    if (customText.trim()) {
      parts.push(`Display exact legible text: "${customText.trim()}".`);
    }
    if (colors.trim()) {
      parts.push(`Colour palette: ${colors.trim()}.`);
    }
    return parts.filter(Boolean).join(' ');
  };

  const handleLoadIntoComposer = () => {
    const finalPrompt = buildFinalPrompt();
    if (!finalPrompt) return;
    markTemplateUsed(template.id);
    onClose();
    applyPromptTemplate(finalPrompt, template.recommendedModel, aspectRatio, true);
    showToast(`Prompt loaded for "${template.title}".`, 'info');
  };

  const handleGenerateNow = () => {
    const finalPrompt = buildFinalPrompt();
    if (!finalPrompt) return;
    markTemplateUsed(template.id);
    onClose();
    applyPromptTemplate(finalPrompt, template.recommendedModel, aspectRatio, true);
    void sendMessage(finalPrompt);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      onClick={onClose}
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-md sm:p-6"
      style={{ backgroundColor: 'var(--sp-overlay)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border md:flex-row"
        style={{
          backgroundColor: 'var(--sp-elevated-solid)',
          borderColor: 'var(--sp-border-strong)',
          boxShadow: 'var(--sp-shadow-lg)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close customizer"
          className="sp-hover absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--sp-surface)', color: 'var(--sp-text)' }}
        >
          <X className="h-4 w-4" />
        </button>

        {/* Artwork preview */}
        <div
          className="flex shrink-0 flex-col items-center justify-center gap-3 p-5 md:w-[270px]"
          style={{ backgroundColor: 'var(--sp-bg)' }}
        >
          <div className="w-40 overflow-hidden rounded-xl border md:w-full" style={{ borderColor: 'var(--sp-border)' }}>
            <TemplateArtwork template={template} />
          </div>
          <div className="text-center">
            <p className="text-xs font-semibold" style={{ color: 'var(--sp-text)' }}>
              {template.title}
            </p>
            <p className="mt-0.5 text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
              {template.category} · {template.aspectRatio}
            </p>
          </div>
        </div>

        {/* Editable Prompt + Quick Customizers */}
        <div className="flex flex-1 flex-col justify-between gap-4 overflow-y-auto p-5 sm:p-6">
          <div className="space-y-4">
            <div className="space-y-2.5 pr-8">
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wider uppercase"
                style={{ color: 'var(--sp-accent)' }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {heading}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['customize', 'Customize This Design'],
                    ['own-way', 'Create in Your Own Way'],
                    ['similar', 'Generate Similar'],
                  ] as const
                ).map(([mId, mLabel]) => (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => switchMode(mId)}
                    className="rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors"
                    style={{
                      backgroundColor: mode === mId ? 'var(--sp-accent-soft)' : 'transparent',
                      borderColor: mode === mId ? 'var(--sp-accent-border)' : 'var(--sp-border)',
                      color: mode === mId ? 'var(--sp-accent)' : 'var(--sp-text-secondary)',
                    }}
                  >
                    {mLabel}
                  </button>
                ))}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
                Modify the prompt below in your own words (replace bracketed parts like <code className="font-mono">[my cafe]</code>) and generate directly.
              </p>
            </div>

            <label className="block space-y-1.5">
              <span className="block text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
                Editable Prompt
              </span>
              <textarea
                rows={4}
                value={editablePrompt}
                onChange={(e) => setEditablePrompt(e.target.value)}
                className="w-full resize-none rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed focus:outline-none sm:text-sm"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-accent-border)',
                  color: 'var(--sp-text)',
                }}
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="block text-[11px] font-medium" style={{ color: 'var(--sp-text-secondary)' }}>
                  Exact Text / Brand Name (optional)
                </span>
                <input
                  type="text"
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder="e.g. Aroma Cafe · Happy Diwali"
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-border)',
                    color: 'var(--sp-text)',
                  }}
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[11px] font-medium" style={{ color: 'var(--sp-text-secondary)' }}>
                  Colours (optional)
                </span>
                <input
                  type="text"
                  value={colors}
                  onChange={(e) => setColors(e.target.value)}
                  placeholder="e.g. midnight blue, gold & cream"
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-border)',
                    color: 'var(--sp-text)',
                  }}
                />
              </label>

              <label className="space-y-1">
                <span className="block text-[11px] font-medium" style={{ color: 'var(--sp-text-secondary)' }}>
                  Visual Style
                </span>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-border)',
                    color: 'var(--sp-text)',
                  }}
                >
                  {STYLE_CHOICES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-[11px] font-medium" style={{ color: 'var(--sp-text-secondary)' }}>
                  Aspect Ratio
                </span>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatioOption)}
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-border)',
                    color: 'var(--sp-text)',
                  }}
                >
                  {ASPECT_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div
            className="flex flex-wrap items-center justify-end gap-2 border-t pt-4"
            style={{ borderColor: 'var(--sp-border)' }}
          >
            <button
              type="button"
              onClick={handleLoadIntoComposer}
              className="sp-hover rounded-lg border px-3.5 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
            >
              Open in Composer
            </button>
            <button
              type="button"
              onClick={handleGenerateNow}
              className="sp-accent-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
            >
              Generate Now
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
