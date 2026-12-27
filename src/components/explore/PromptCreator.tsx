import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useStudio } from '../../state/StudioContext';
import type { AspectRatioOption } from '../../types/studio';

const ASPECT_OPTIONS: AspectRatioOption[] = ['1:1', '4:5', '3:4', '16:9', '9:16', '3:2', '2:3'];

const STYLE_OPTIONS = [
  'Auto',
  'Photorealistic Editorial',
  'Minimalist Luxury',
  'Festive Traditional Poster',
  'Cinematic Concept Art',
  'Modern Graphic Design',
  'Architectural Photography',
  'Commercial Product Ad',
];

const LIGHTING_OPTIONS = [
  'Auto',
  'Soft morning sunlight',
  'Golden hour backlight',
  'Diffused overcast daylight',
  'Moody studio rim light',
  'Warm lantern / diya glow',
  'Blue hour twilight',
];

const CAMERA_OPTIONS = [
  'Auto',
  'Eye-level 50mm lens',
  'Wide-angle 24mm establishing shot',
  'Overhead flat-lay',
  'Low-angle heroic perspective',
  'Macro close-up shallow depth of field',
  'Editorial portrait 85mm',
];

const MOOD_OPTIONS = [
  'Auto',
  'Calm & serene',
  'Warm & inviting',
  'Luxury & refined',
  'Dramatic & cinematic',
  'Joyful & festive',
  'Crisp & professional',
];

function buildStructuredPrompt(fields: {
  subject: string;
  aspectRatio: AspectRatioOption;
  style: string;
  composition: string;
  lighting: string;
  environment: string;
  camera: string;
  mood: string;
  palette: string;
  exactText: string;
  refinePass: number;
}): string {
  const parts: string[] = [];
  const stylePhrase =
    fields.style && fields.style !== 'Auto'
      ? `in a ${fields.style.toLowerCase()} style`
      : 'with refined professional art direction';

  parts.push(`Create a high-craft visual ${stylePhrase} (${fields.aspectRatio} aspect ratio): ${fields.subject.trim()}.`);

  if (fields.environment.trim()) parts.push(`Environment: ${fields.environment.trim()}.`);
  if (fields.composition.trim()) parts.push(`Composition: ${fields.composition.trim()}.`);
  if (fields.lighting !== 'Auto') parts.push(`Lighting: ${fields.lighting}.`);
  if (fields.camera !== 'Auto') parts.push(`Camera perspective: ${fields.camera}.`);
  if (fields.mood !== 'Auto') parts.push(`Mood: ${fields.mood}.`);
  if (fields.palette.trim()) parts.push(`Colour palette: ${fields.palette.trim()}.`);

  if (fields.exactText.trim()) {
    parts.push(`Display exact legible typography reading: "${fields.exactText.trim()}".`);
  }

  parts.push('Balanced visual hierarchy, crisp focal clarity, clean margins, no watermarks or unwanted artifacts.');

  if (fields.refinePass === 1) {
    parts.push('Elevate surface texture fidelity and refine foreground-to-background depth separation.');
  } else if (fields.refinePass >= 2) {
    parts.push('Apply gallery-grade color cohesion, restrained contrast, and razor-sharp editorial framing.');
  }

  return parts.join(' ');
}

export function PromptCreator() {
  const {
    promptCreatorSeed,
    setPromptCreatorSeed,
    applyPromptTemplate,
    showToast,
  } = useStudio();

  const [subject, setSubject] = useState(promptCreatorSeed?.idea ?? '');
  const [controlsOpen, setControlsOpen] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>(
    promptCreatorSeed?.aspectRatio ?? '4:5'
  );
  const [style, setStyle] = useState(promptCreatorSeed?.styleHint ?? 'Auto');
  const [composition, setComposition] = useState('');
  const [lighting, setLighting] = useState('Auto');
  const [environment, setEnvironment] = useState('');
  const [camera, setCamera] = useState('Auto');
  const [mood, setMood] = useState('Auto');
  const [palette, setPalette] = useState('');
  const [exactText, setExactText] = useState('');
  const [refinePass, setRefinePass] = useState(0);
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!promptCreatorSeed) return;
    setSubject(promptCreatorSeed.idea);
    if (promptCreatorSeed.aspectRatio) setAspectRatio(promptCreatorSeed.aspectRatio);
    if (promptCreatorSeed.styleHint) setStyle(promptCreatorSeed.styleHint);
    setPromptCreatorSeed(null);
  }, [promptCreatorSeed, setPromptCreatorSeed]);

  const handleBuild = (nextRefine = 0) => {
    if (!subject.trim()) {
      showToast('Describe your subject or idea first.', 'error');
      return;
    }
    setRefinePass(nextRefine);
    setGeneratedPrompt(
      buildStructuredPrompt({
        subject,
        aspectRatio,
        style,
        composition,
        lighting,
        environment,
        camera,
        mood,
        palette,
        exactText,
        refinePass: nextRefine,
      })
    );
  };

  const handleCopy = async () => {
    if (!generatedPrompt.trim()) return;
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Could not copy prompt.', 'error');
    }
  };

  const handleUseInChat = () => {
    if (!generatedPrompt.trim()) return;
    applyPromptTemplate(generatedPrompt.trim(), 'auto', aspectRatio, true);
    showToast('Prompt sent to the studio composer. Press Generate when ready.', 'info');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div
        className="rounded-2xl border p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--sp-elevated-solid)',
          borderColor: 'var(--sp-border-strong)',
          boxShadow: 'var(--sp-shadow-sm)',
        }}
      >
        <label className="block space-y-2">
          <span className="text-sm font-medium" style={{ color: 'var(--sp-text)' }}>
            Subject / Idea
          </span>
          <textarea
            rows={3}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                handleBuild(0);
              }
            }}
            placeholder='e.g. "RMS Titanic sailing past Vizag RK Beach at twilight" or "Minimalist Diwali greeting for a boutique store"'
            className="w-full resize-none rounded-xl border px-4 py-3 text-sm leading-relaxed focus:outline-none"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-border)',
              color: 'var(--sp-text)',
            }}
          />
        </label>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setControlsOpen((v) => !v)}
            aria-expanded={controlsOpen}
            className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors"
            style={{
              borderColor: controlsOpen ? 'var(--sp-accent-border)' : 'var(--sp-border)',
              color: controlsOpen ? 'var(--sp-accent)' : 'var(--sp-text-secondary)',
            }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Fine-tune details
            {controlsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => handleBuild(0)}
            className="sp-accent-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Build Prompt
          </button>
        </div>

        {controlsOpen && (
          <div
            className="animate-fade-in mt-5 space-y-4 border-t pt-5"
            style={{ borderColor: 'var(--sp-border)' }}
          >
            {/* Aspect Ratio */}
            <div className="space-y-2">
              <span className="block text-xs font-medium" style={{ color: 'var(--sp-text-secondary)' }}>
                Aspect ratio
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ASPECT_OPTIONS.map((ratio) => {
                  const active = aspectRatio === ratio;
                  return (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspectRatio(ratio)}
                      className="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--sp-accent-soft)' : 'var(--sp-surface)',
                        borderColor: active ? 'var(--sp-accent-border)' : 'var(--sp-border)',
                        color: active ? 'var(--sp-accent)' : 'var(--sp-text-secondary)',
                      }}
                    >
                      {ratio}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Style</span>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                >
                  {STYLE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Lighting</span>
                <select
                  value={lighting}
                  onChange={(e) => setLighting(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                >
                  {LIGHTING_OPTIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Camera perspective</span>
                <select
                  value={camera}
                  onChange={(e) => setCamera(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                >
                  {CAMERA_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Mood</span>
                <select
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                >
                  {MOOD_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Environment</span>
                <input
                  type="text"
                  value={environment}
                  onChange={(e) => setEnvironment(e.target.value)}
                  placeholder="e.g. coastal beach, quiet courtyard, studio"
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Composition</span>
                <input
                  type="text"
                  value={composition}
                  onChange={(e) => setComposition(e.target.value)}
                  placeholder="e.g. rule of thirds, centered subject"
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Colour palette</span>
                <input
                  type="text"
                  value={palette}
                  onChange={(e) => setPalette(e.target.value)}
                  placeholder="e.g. cool slate blue, silver & cream"
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                />
              </label>

              <label className="space-y-1">
                <span className="block text-xs" style={{ color: 'var(--sp-text-secondary)' }}>Exact text (optional)</span>
                <input
                  type="text"
                  value={exactText}
                  onChange={(e) => setExactText(e.target.value)}
                  placeholder="Headline or caption to display"
                  className="w-full rounded-lg border px-3 py-2 text-xs focus:outline-none"
                  style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {generatedPrompt && (
        <div
          className="animate-fade-slide-up space-y-4 rounded-2xl border p-5 sm:p-6"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-border-strong)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--sp-text)' }}>
              Ready-to-use prompt
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
              Editable · {aspectRatio}
            </span>
          </div>

          <textarea
            rows={4}
            value={generatedPrompt}
            onChange={(e) => setGeneratedPrompt(e.target.value)}
            className="w-full resize-none rounded-xl border p-3.5 text-sm leading-relaxed focus:outline-none"
            style={{
              backgroundColor: 'var(--sp-elevated-solid)',
              borderColor: 'var(--sp-border)',
              color: 'var(--sp-text)',
            }}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBuild(Math.min(refinePass + 1, 2))}
              className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refine
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
              style={{ borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleUseInChat}
              className="sp-accent-btn ml-auto inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold"
            >
              Send to Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
