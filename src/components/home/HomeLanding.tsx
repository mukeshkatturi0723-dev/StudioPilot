import { useMemo, useRef } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { CREATIVE_TEMPLATES } from '../../data/templates';
import { useStudio } from '../../state/StudioContext';
import type { AspectRatioOption } from '../../types/studio';
import { StudioLogo } from '../brand/StudioLogo';
import { ChatComposer } from '../chat/ChatComposer';

const FEATURED_HOME_IDS = [
  'des-skincare-luxury',
  'cel-grand-opening',
  'fest-sankranti',
  'oth-travel-peaks',
];

const QUICK_PROMPT_CHIPS: Array<{
  label: string;
  prompt: string;
  aspectRatio: AspectRatioOption;
}> = [
  {
    label: 'New Year 2027 party invite',
    prompt:
      'Luxury modern editorial New Year\'s Eve 2027 party invitation poster in deep midnight obsidian and champagne gold, subtle architectural light rays and soft golden bokeh, crisp serif headline "NEW YEAR\'S EVE 2027" with clean minimalist event details layout.',
    aspectRatio: '4:5',
  },
  {
    label: 'Luxury product campaign',
    prompt:
      'Minimalist commercial studio photograph of a frosted amber glass serum bottle resting on wet black volcanic stone, soft rim lighting, delicate water droplets, shallow depth of field, high-end editorial aesthetic.',
    aspectRatio: '4:5',
  },
  {
    label: 'Minimal brand logo concept',
    prompt:
      'Minimalist modern geometric brand mark logo for a specialty coffee roastery, refined terracotta and charcoal palette, presented cleanly on a matte textured stone backdrop, balanced negative space.',
    aspectRatio: '1:1',
  },
  {
    label: 'Misty alpine lake at dawn',
    prompt:
      'Serene wide-angle photograph of a quiet wooden boat drifting on a glassy misty mountain lake at blue-hour dawn, snow-dusted pine peaks in the distance, soft golden horizon light, editorial travel photography.',
    aspectRatio: '16:9',
  },
];

export function HomeLanding() {
  const {
    setComposerInput,
    updateSettings,
    setActiveView,
    applyPromptTemplate,
    markTemplateUsed,
  } = useStudio();

  const templatesSectionRef = useRef<HTMLDivElement | null>(null);

  const featuredCards = useMemo(
    () =>
      FEATURED_HOME_IDS.map((id) => CREATIVE_TEMPLATES.find((t) => t.id === id)).filter(
        (t): t is NonNullable<typeof t> => Boolean(t)
      ),
    []
  );

  const scrollToTemplates = () => {
    templatesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex-1 overflow-y-auto px-3 sm:px-8">
      {/* First-screen AI Agent Hero: upper brand header, open middle breathing space, bottom-docked Antigravity-style prompt bar */}
      <section className="mx-auto flex h-full min-h-[460px] max-w-4xl flex-col items-center pb-2 pt-6 sm:pb-5 sm:pt-12">
        {/* Upper brand & prompt heading */}
        <div className="animate-logo-reveal flex flex-col items-center text-center">
          <StudioLogo variant="stacked" size="lg" showTagline />
          <h1
            className="font-serif-display mt-4 text-[24px] leading-[1.15] tracking-tight sm:mt-7 sm:text-5xl"
            style={{ color: 'var(--sp-text)' }}
          >
            What would you like to create today?
          </h1>
        </div>

        {/* Open middle breathing space */}
        <div className="flex-1" aria-hidden="true" />

        {/* Bottom-docked Antigravity-style Prompt Bar + compact suggestions */}
        <div className="flex w-full max-w-3xl flex-col items-center gap-2.5">
          <div className="flex w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {QUICK_PROMPT_CHIPS.map((chip, idx) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setComposerInput(chip.prompt);
                  updateSettings({ aspectRatio: chip.aspectRatio });
                }}
                className={`sp-hover items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] transition-colors sm:px-3.5 sm:py-1.5 sm:text-xs ${
                  idx >= 2 ? 'hidden sm:inline-flex' : 'inline-flex'
                }`}
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-border)',
                  color: 'var(--sp-text-secondary)',
                }}
              >
                <span>{chip.label}</span>
                <ArrowUpRight className="h-3 w-3 opacity-60" style={{ color: 'var(--sp-accent)' }} />
              </button>
            ))}
          </div>

          <div className="w-full">
            <ChatComposer embedded />
          </div>

          <button
            type="button"
            onClick={scrollToTemplates}
            className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] transition-opacity hover:opacity-80"
            style={{ color: 'var(--sp-text-muted)' }}
          >
            <span>Scroll down for templates</span>
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      </section>

      {/* Below-the-fold Templates Section */}
      <section
        ref={templatesSectionRef}
        className="mx-auto max-w-4xl space-y-3 border-t pb-12 pt-8"
        style={{ borderColor: 'var(--sp-border)' }}
      >
        <div className="flex items-center justify-between px-0.5">
          <span
            className="text-[11px] font-medium tracking-wider uppercase"
            style={{ color: 'var(--sp-text-muted)' }}
          >
            Visual starting points
          </span>
          <button
            type="button"
            onClick={() => setActiveView('explore')}
            className="text-xs font-medium hover:opacity-80"
            style={{ color: 'var(--sp-accent)' }}
          >
            Explore all templates →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {featuredCards.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                markTemplateUsed(tpl.id);
                applyPromptTemplate(tpl.prompt, tpl.recommendedModel, tpl.aspectRatio, true);
              }}
              className="group overflow-hidden rounded-xl border text-left transition-all"
              style={{
                backgroundColor: 'var(--sp-surface)',
                borderColor: 'var(--sp-border)',
              }}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <img
                  src={tpl.imageUrl}
                  alt={tpl.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
                <span
                  className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[9px] font-medium backdrop-blur-sm"
                  style={{ backgroundColor: 'rgba(8,13,20,0.72)', color: '#f3f6fb' }}
                >
                  {tpl.category}
                </span>
              </div>
              <div className="p-2.5">
                <p className="truncate text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
                  {tpl.title}
                </p>
                <p className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>
                  Click to edit prompt
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
