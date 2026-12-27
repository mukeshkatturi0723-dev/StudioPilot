import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  CREATIVE_TEMPLATES,
  getUpcomingFestivalTemplates,
  TEMPLATE_CATEGORIES,
  type CreativeTemplate,
  type TemplateCategory,
} from '../../data/templates';
import { useStudio } from '../../state/StudioContext';
import { PromptCreator } from '../explore/PromptCreator';
import { TemplateArtwork } from '../explore/TemplateArtwork';
import { TemplateCustomizerModal } from '../explore/TemplateCustomizerModal';

type ExploreFilter = 'All' | TemplateCategory | 'Business';

export function ExploreView() {
  const {
    exploreTab,
    setExploreTab,
    markTemplateUsed,
    applyPromptTemplate,
    showToast,
  } = useStudio();

  const [selectedFilter, setSelectedFilter] = useState<ExploreFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [customizer, setCustomizer] = useState<{
    template: CreativeTemplate;
    mode: 'customize' | 'own-way' | 'similar';
  } | null>(null);

  const upcomingFestivals = useMemo(() => getUpcomingFestivalTemplates(new Date(), 4), []);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CREATIVE_TEMPLATES.filter((t) => {
      if (selectedFilter === 'Business') {
        if (
          t.occasion.toLowerCase() !== 'business' &&
          !`${t.title} ${t.description}`.toLowerCase().includes('cafe')
        ) {
          return false;
        }
      } else if (selectedFilter !== 'All' && t.category !== selectedFilter) {
        return false;
      }

      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.occasion.toLowerCase().includes(q) ||
        t.variantLabel.toLowerCase().includes(q) ||
        t.prompt.toLowerCase().includes(q)
      );
    });
  }, [selectedFilter, searchQuery]);

  const handleUseTemplate = (template: CreativeTemplate) => {
    markTemplateUsed(template.id);
    applyPromptTemplate(template.prompt, template.recommendedModel, template.aspectRatio, true);
    showToast(
      `Loaded "${template.title}" prompt into composer — edit any bracketed text & generate.`,
      'info'
    );
  };

  const showUpcomingStrip =
    exploreTab === 'gallery' &&
    selectedFilter === 'All' &&
    !searchQuery.trim() &&
    upcomingFestivals.length > 0;

  const filterOptions: Array<{ id: ExploreFilter; label: string; count: number }> = [
    { id: 'All', label: 'All', count: CREATIVE_TEMPLATES.length },
    ...TEMPLATE_CATEGORIES.map((cat) => ({
      id: cat as ExploreFilter,
      label: cat,
      count: CREATIVE_TEMPLATES.filter((t) => t.category === cat).length,
    })),
    {
      id: 'Business',
      label: 'Business & Cafe',
      count: CREATIVE_TEMPLATES.filter(
        (t) =>
          t.occasion.toLowerCase() === 'business' ||
          `${t.title} ${t.description}`.toLowerCase().includes('cafe')
      ).length,
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-[1440px] space-y-6">
        {/* Header & single Templates / Prompt Generator toggle */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-serif-display text-3xl tracking-tight" style={{ color: 'var(--sp-text)' }}>
              Explore
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--sp-text-secondary)' }}>
              {exploreTab === 'gallery'
                ? 'Click any design to edit its prompt in your own words and generate immediately.'
                : 'Turn a simple idea into a structured, ready-to-generate prompt.'}
            </p>
          </div>

          <div
            className="inline-flex shrink-0 self-start rounded-xl border p-1 sm:self-auto"
            style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)' }}
          >
            <button
              type="button"
              onClick={() => setExploreTab('gallery')}
              className="rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor: exploreTab === 'gallery' ? 'var(--sp-elevated-solid)' : 'transparent',
                color: exploreTab === 'gallery' ? 'var(--sp-text)' : 'var(--sp-text-secondary)',
                boxShadow: exploreTab === 'gallery' ? 'var(--sp-shadow-sm)' : 'none',
              }}
            >
              Templates ({CREATIVE_TEMPLATES.length})
            </button>
            <button
              type="button"
              onClick={() => setExploreTab('prompt-creator')}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor: exploreTab === 'prompt-creator' ? 'var(--sp-elevated-solid)' : 'transparent',
                color: exploreTab === 'prompt-creator' ? 'var(--sp-text)' : 'var(--sp-text-secondary)',
                boxShadow: exploreTab === 'prompt-creator' ? 'var(--sp-shadow-sm)' : 'none',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
              Prompt Generator
            </button>
          </div>
        </div>

        {exploreTab === 'prompt-creator' ? (
          <div className="pt-2">
            <PromptCreator />
          </div>
        ) : (
          <>
            {/* Single Clean Category Filter Bar + Search (zero duplicate buttons) */}
            <div
              className="flex flex-col gap-3 border-b pb-4 lg:flex-row lg:items-center lg:justify-between"
              style={{ borderColor: 'var(--sp-border)' }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {filterOptions.map(({ id, label, count }) => {
                  const active = selectedFilter === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedFilter(id)}
                      className="rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--sp-accent-soft)' : 'transparent',
                        borderColor: active ? 'var(--sp-accent-border)' : 'var(--sp-border)',
                        color: active ? 'var(--sp-accent)' : 'var(--sp-text-secondary)',
                      }}
                    >
                      {label} <span className="ml-1 opacity-65">{count}</span>
                    </button>
                  );
                })}
              </div>

              <div
                className="flex w-full items-center gap-2 rounded-xl border px-3 py-2 lg:max-w-xs"
                style={{ backgroundColor: 'var(--sp-elevated-solid)', borderColor: 'var(--sp-border)' }}
              >
                <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--sp-text-muted)' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Diwali, cafe, wedding, Titanic..."
                  className="w-full bg-transparent text-xs focus:outline-none sm:text-sm"
                  style={{ color: 'var(--sp-text)' }}
                />
              </div>
            </div>

            {/* Upcoming & Seasonal Festival Highlights */}
            {showUpcomingStrip && (
              <section className="space-y-2.5">
                <h2
                  className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase"
                  style={{ color: 'var(--sp-text-secondary)' }}
                >
                  <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
                  Upcoming Festival Picks
                </h2>
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                  {upcomingFestivals.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setCustomizer({ template: tpl, mode: 'customize' })}
                      className="group overflow-hidden rounded-xl border text-left transition-all"
                      style={{
                        backgroundColor: 'var(--sp-elevated-solid)',
                        borderColor: 'var(--sp-accent-border)',
                      }}
                    >
                      <div className="overflow-hidden">
                        <div className="transition-transform duration-300 group-hover:scale-[1.03]">
                          <TemplateArtwork template={tpl} />
                        </div>
                      </div>
                      <div className="p-2.5">
                        <p className="truncate text-xs font-semibold" style={{ color: 'var(--sp-text)' }}>
                          {tpl.title}
                        </p>
                        <p className="mt-0.5 truncate text-[10px]" style={{ color: 'var(--sp-accent)' }}>
                          Edit prompt & customize →
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Main Template Grid — 1-click opens Prompt & Design Studio */}
            {filteredTemplates.length === 0 ? (
              <div
                className="rounded-2xl border py-16 text-center text-sm"
                style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text-muted)' }}
              >
                No templates match your current filter.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                {filteredTemplates.map((template) => (
                  <article
                    key={template.id}
                    className="group flex flex-col overflow-hidden rounded-xl border transition-all"
                    style={{
                      backgroundColor: 'var(--sp-elevated-solid)',
                      borderColor: 'var(--sp-border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setCustomizer({ template, mode: 'customize' })}
                      className="relative block w-full overflow-hidden text-left focus:outline-none"
                      aria-label={`Customize ${template.title}`}
                    >
                      <div className="transition-transform duration-300 group-hover:scale-[1.03]">
                        <TemplateArtwork template={template} />
                      </div>
                      <span
                        className="pointer-events-none absolute left-2 top-2 rounded-full px-2 py-0.5 text-[9px] font-medium backdrop-blur-sm"
                        style={{ backgroundColor: 'rgba(8, 13, 20, 0.72)', color: '#f3f6fb' }}
                      >
                        {template.variantLabel}
                      </span>
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => setCustomizer({ template, mode: 'customize' })}
                          className="block truncate text-left text-xs font-semibold hover:underline"
                          style={{ color: 'var(--sp-text)' }}
                        >
                          {template.title}
                        </button>
                        <p className="mt-0.5 line-clamp-1 text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>
                          {template.description}
                        </p>
                      </div>

                      <div
                        className="mt-2.5 flex items-center gap-1.5 border-t pt-2"
                        style={{ borderColor: 'var(--sp-border)' }}
                      >
                        <button
                          type="button"
                          onClick={() => handleUseTemplate(template)}
                          title="Load prompt into composer"
                          className="sp-hover inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-lg border px-1.5 text-[10px] font-medium"
                          style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
                        >
                          <ArrowUpRight className="h-3 w-3" />
                          Use
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomizer({ template, mode: 'customize' })}
                          title="Edit prompt & customize design"
                          className="sp-accent-soft inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-lg px-1.5 text-[10px] font-medium hover:opacity-85"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          Edit Prompt
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {customizer && (
        <TemplateCustomizerModal
          template={customizer.template}
          mode={customizer.mode}
          onClose={() => setCustomizer(null)}
        />
      )}
    </div>
  );
}
