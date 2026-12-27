import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  FolderOpen,
  Home,
  Images,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { useStudio } from '../../state/StudioContext';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  icon: typeof Home;
  action: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const {
    createNewConversation,
    setActiveView,
    setExploreTab,
    resolvedTheme,
    setTheme,
    conversations,
    selectConversation,
  } = useStudio();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: 'home',
        label: 'Go to Home',
        hint: 'Creative landing & composer',
        icon: Home,
        action: () => createNewConversation(),
      },
      {
        id: 'new-chat',
        label: 'Start New Creation',
        hint: 'Clear composer for a new visual',
        icon: Plus,
        action: () => createNewConversation(),
      },
      {
        id: 'explore',
        label: 'Explore Templates',
        hint: 'Design, Festival, Celebrations & Others',
        icon: Compass,
        action: () => {
          setExploreTab('gallery');
          setActiveView('explore');
        },
      },
      {
        id: 'prompt-gen',
        label: 'Open Prompt Generator',
        hint: 'Turn a short idea into a studio prompt',
        icon: Sparkles,
        action: () => {
          setExploreTab('prompt-creator');
          setActiveView('explore');
        },
      },
      {
        id: 'projects',
        label: 'Open Projects',
        hint: 'Campaigns & organized collections',
        icon: FolderOpen,
        action: () => setActiveView('projects'),
      },
      {
        id: 'creations',
        label: 'View All Creations',
        hint: 'Gallery of generated images',
        icon: Images,
        action: () => setActiveView('creations'),
      },
      {
        id: 'myspace',
        label: 'Open MySpace',
        hint: 'Profile, settings & account controls',
        icon: User,
        action: () => setActiveView('profile'),
      },
      {
        id: 'theme',
        label: resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        hint: 'Toggle workspace appearance',
        icon: resolvedTheme === 'dark' ? Sun : Moon,
        action: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'),
      },
    ];

    const chatItems: CommandItem[] = conversations.slice(0, 6).map((c) => ({
      id: `conv-${c.id}`,
      label: c.title,
      hint: 'Recent chat',
      icon: Images,
      action: () => selectConversation(c.id),
    }));

    return [...base, ...chatItems];
  }, [
    conversations,
    createNewConversation,
    resolvedTheme,
    selectConversation,
    setActiveView,
    setExploreTab,
    setTheme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)
    );
  }, [commands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const runItem = (item?: CommandItem) => {
    if (!item) return;
    item.action();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onClick={onClose}
      className="animate-fade-in fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[14vh] backdrop-blur-sm"
      style={{ backgroundColor: 'var(--sp-overlay)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) =>
              filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
            );
          } else if (e.key === 'Enter') {
            e.preventDefault();
            runItem(filtered[activeIndex]);
          }
        }}
        className="w-full max-w-lg overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--sp-elevated-solid)',
          borderColor: 'var(--sp-border-strong)',
          boxShadow: 'var(--sp-shadow-lg)',
        }}
      >
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--sp-border)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--sp-accent)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to view, template tool, or recent chat..."
            className="w-full bg-transparent text-sm focus:outline-none"
            style={{ color: 'var(--sp-text)' }}
          />
          <kbd
            className="hidden rounded border px-1.5 py-0.5 text-[10px] font-mono sm:inline-block"
            style={{
              borderColor: 'var(--sp-border-strong)',
              color: 'var(--sp-text-muted)',
            }}
          >
            ESC
          </kbd>
        </div>

        <ul className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
              No matching commands.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => runItem(item)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--sp-active)' : 'transparent',
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className="h-4 w-4 shrink-0"
                        style={{
                          color: selected ? 'var(--sp-accent)' : 'var(--sp-text-muted)',
                        }}
                      />
                      <span className="truncate text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
                        {item.label}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                      {item.hint}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
