import { useMemo, useState } from 'react';
import { Images, Plus, Search } from 'lucide-react';
import { getFriendlyModelName, MODEL_OPTIONS } from '../../data/suggestions';
import { useStudio } from '../../state/StudioContext';
import { MediaResultCard } from '../workspace/MediaResultCard';

export function CreationsView() {
  const { allCreations, createNewConversation } = useStudio();
  const [searchQuery, setSearchQuery] = useState('');
  const [modelFilter, setModelFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  const modelChoices = useMemo(
    () => MODEL_OPTIONS.filter((m) => m.id !== 'auto'),
    []
  );

  const filteredCreations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allCreations.filter((item) => {
      if (modelFilter !== 'all' && item.model !== modelFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q) ||
        getFriendlyModelName(item.model).toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      const ta = Date.parse(a.createdAt) || 0;
      const tb = Date.parse(b.createdAt) || 0;
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
  }, [allCreations, searchQuery, modelFilter, sortOrder]);

  return (
    <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1
              className="font-serif-display text-3xl tracking-tight sm:text-4xl"
              style={{ color: 'var(--sp-text)' }}
            >
              Creations
            </h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--sp-text-secondary)' }}>
              {allCreations.length === 0
                ? 'Your generated and edited images will appear here.'
                : `${allCreations.length} artwork${allCreations.length === 1 ? '' : 's'} saved locally.`}
            </p>
          </div>

          <button
            type="button"
            onClick={createNewConversation}
            className="sp-accent-btn inline-flex items-center gap-1.5 self-start rounded-lg px-3.5 py-2 text-xs font-medium sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5" />
            New Creation
          </button>
        </div>

        {allCreations.length > 0 && (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div
              className="flex flex-1 items-center gap-2 rounded-xl border px-3 py-2"
              style={{
                backgroundColor: 'var(--sp-elevated)',
                borderColor: 'var(--sp-border)',
              }}
            >
              <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--sp-text-muted)' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search prompts or titles..."
                className="w-full bg-transparent text-sm focus:outline-none"
                style={{ color: 'var(--sp-text)' }}
              />
            </div>

            <select
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              aria-label="Filter by model"
              className="rounded-xl border px-3 py-2 text-xs font-medium focus:outline-none"
              style={{
                backgroundColor: 'var(--sp-elevated)',
                borderColor: 'var(--sp-border)',
                color: 'var(--sp-text)',
              }}
            >
              <option value="all">All models</option>
              {modelChoices.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              aria-label="Sort by date"
              className="rounded-xl border px-3 py-2 text-xs font-medium focus:outline-none"
              style={{
                backgroundColor: 'var(--sp-elevated)',
                borderColor: 'var(--sp-border)',
                color: 'var(--sp-text)',
              }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        )}

        {allCreations.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center rounded-2xl border py-20 text-center"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-border)',
            }}
          >
            <Images className="mb-3 h-8 w-8" style={{ color: 'var(--sp-text-muted)' }} />
            <h2 className="text-base font-medium" style={{ color: 'var(--sp-text)' }}>
              No creations yet
            </h2>
            <p className="mt-1 max-w-sm text-sm" style={{ color: 'var(--sp-text-muted)' }}>
              Start a chat to generate or edit your first image.
            </p>
          </div>
        ) : filteredCreations.length === 0 ? (
          <p className="py-12 text-center text-sm" style={{ color: 'var(--sp-text-muted)' }}>
            No creations match your current search or filter.
          </p>
        ) : (
          <div className="columns-1 gap-5 space-y-5 sm:columns-2 lg:columns-3">
            {filteredCreations.map((item) => (
              <div key={item.id} className="break-inside-avoid">
                <MediaResultCard result={item} compact />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
