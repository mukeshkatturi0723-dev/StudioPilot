import { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CREATIVE_TEMPLATES } from '../../data/templates';
import { useStudio } from '../../state/StudioContext';
import type { AspectRatioOption } from '../../types/studio';
import { StudioLogo } from '../brand/StudioLogo';
import { ChatComposer } from '../chat/ChatComposer';

const FEATURED_HOME_IDS = [
  'fest-diwali',
  'oth-titanic-vizag',
  'des-cafe-menu',
  'des-architectural-calm',
];

const QUICK_PROMPT_CHIPS: Array<{
  label: string;
  prompt: string;
  aspectRatio: AspectRatioOption;
}> = [
  {
    label: 'Diwali poster for my cafe',
    prompt:
      'Create a warm, premium Diwali celebration poster for my cafe [Cafe Name] featuring glowing brass diyas, coffee aroma, marigold petals on deep indigo silk, and clean space for greeting text.',
    aspectRatio: '4:5',
  },
  {
    label: 'RMS Titanic at Vizag RK Beach',
    prompt:
      'Cinematic wide-angle photograph of the historic 1912 four-funnel RMS Titanic sailing offshore past Ramakrishna Beach in Visakhapatnam, India along the Bay of Bengal at twilight, authentic scale and sea mist.',
    aspectRatio: '16:9',
  },
  {
    label: 'Minimal slate backdrop (no text)',
    prompt:
      'Pure typography-free minimalist architectural background of sculpted dark matte slate stone planes illuminated by soft cool morning light, calm executive aesthetic, strictly no text.',
    aspectRatio: '16:9',
  },
  {
    label: 'Kerala backwaters monsoon',
    prompt:
      'Traditional Kerala tiled-roof wooden hut beside a tranquil rain-filled backwater lake during monsoon, lush emerald coconut palms, small wooden boat gliding calmly across muted teal water.',
    aspectRatio: '16:9',
  },
];

export function HomeLanding() {
  const {
    setComposerInput,
    updateSettings,
    setActiveView,
    setExploreTab,
    applyPromptTemplate,
    markTemplateUsed,
  } = useStudio();

  const featuredCards = useMemo(
    () =>
      FEATURED_HOME_IDS.map((id) => CREATIVE_TEMPLATES.find((t) => t.id === id)).filter(
        (t): t is NonNullable<typeof t> => Boolean(t)
      ),
    []
  );

  return (
    <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center gap-6 pb-4">
        {/* Prominent Brand Logo & Tagline */}
        <div className="animate-fade-in flex flex-col items-center text-center">
          <StudioLogo variant="stacked" size="lg" showTagline />
          <h1
            className="font-serif-display mt-5 text-3xl leading-tight tracking-tight sm:text-5xl"
            style={{ color: 'var(--sp-text)' }}
          >
            What would you like to create today?
          </h1>
        </div>

        {/* Focal Prompt Composer (submitting transitions naturally into Chat) */}
        <div className="w-full max-w-4xl">
          <ChatComposer embedded />
        </div>

        {/* Clickable Starter Prompts (populates composer — never auto-generates) */}
        <div className="flex w-full max-w-4xl flex-wrap items-center justify-center gap-2">
          {QUICK_PROMPT_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setComposerInput(chip.prompt);
                updateSettings({ aspectRatio: chip.aspectRatio });
              }}
              className="sp-hover inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors"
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

        {/* 4 Real Visual Inspiration Cards */}
        <div className="w-full max-w-4xl space-y-2.5 pt-1">
          <div className="flex items-center justify-between px-0.5">
            <span
              className="text-[11px] font-medium tracking-wider uppercase"
              style={{ color: 'var(--sp-text-muted)' }}
            >
              Visual starting points
            </span>
            <button
              type="button"
              onClick={() => {
                setExploreTab('gallery');
                setActiveView('explore');
              }}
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
        </div>
      </div>
    </div>
  );
}
