import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Compass,
  FolderOpen,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Search,
  SquarePen,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useStudio } from '../../state/StudioContext';
import { StudioLogo, StudioMark } from '../brand/StudioLogo';

/**
 * Minimal, intuitive 5-item navigation:
 *  1. Home
 *  2. Explore (Templates + Prompt Generator)
 *  3. Projects
 *  4. Recent Chats
 *  5. MySpace (Profile + Settings + Account Actions)
 */
export function LeftSidebar() {
  const {
    user,
    isGuest,
    activeView,
    setActiveView,
    leftSidebarOpen,
    setLeftSidebarOpen,
    conversations,
    activeConversationId,
    selectConversation,
    createNewConversation,
    renameConversation,
    deleteConversation,
  } = useStudio();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (renamingId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [renamingId]);

  useEffect(() => {
    if (!menuOpenId) return;
    const close = () => setMenuOpenId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpenId]);

  const filteredConversations = searchQuery.trim()
    ? conversations.filter((c) =>
        c.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : conversations;

  const closeMobile = () => {
    if (window.innerWidth < 1024) setLeftSidebarOpen(false);
  };

  const commitRename = (id: string) => {
    if (renameValue.trim()) {
      renameConversation(id, renameValue.trim());
    }
    setRenamingId(null);
  };

  const isHomeActive = activeView === 'chat' && !activeConversationId;
  const isMySpaceActive = activeView === 'profile' || activeView === 'settings';

  return (
    <>
      {leftSidebarOpen && (
        <div
          className="fixed inset-0 z-30 backdrop-blur-[2px] lg:hidden"
          style={{ backgroundColor: 'var(--sp-overlay)' }}
          onClick={() => setLeftSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Workspace Navigation"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r transition-all duration-200 lg:static ${
          leftSidebarOpen
            ? 'w-64 translate-x-0'
            : 'w-64 -translate-x-full lg:w-16 lg:translate-x-0'
        }`}
        style={{
          backgroundColor: 'var(--sp-surface)',
          borderColor: 'var(--sp-border)',
        }}
      >
        {/* Brand header */}
        <div
          className={`flex h-14 shrink-0 items-center ${
            leftSidebarOpen ? 'justify-between px-3.5' : 'justify-center px-2'
          }`}
        >
          {leftSidebarOpen ? (
            <button
              type="button"
              onClick={() => {
                createNewConversation();
                closeMobile();
              }}
              className="focus:outline-none"
              aria-label="StudioPilot Home"
            >
              <StudioLogo variant="horizontal" size="sm" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setLeftSidebarOpen(true)}
              aria-label="Expand navigation"
              title="Expand navigation"
              className="sp-hover flex h-9 w-9 items-center justify-center rounded-lg"
            >
              <StudioMark className="h-6 w-6" />
            </button>
          )}

          {leftSidebarOpen && (
            <button
              type="button"
              onClick={() => setLeftSidebarOpen(false)}
              aria-label="Collapse navigation"
              title="Collapse navigation"
              className="sp-hover flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ color: 'var(--sp-text-muted)' }}
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Core navigation */}
        <nav aria-label="Main navigation" className="space-y-1 px-2.5 pb-2 pt-1">
          {!leftSidebarOpen && (
            <button
              type="button"
              onClick={() => setLeftSidebarOpen(true)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="sp-hover hidden h-9 w-full items-center justify-center rounded-lg lg:flex"
              style={{ color: 'var(--sp-text-muted)' }}
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          {/* 1. New Chat */}
          <button
            type="button"
            data-tour="new-chat"
            onClick={() => {
              createNewConversation();
              closeMobile();
            }}
            title="New Chat"
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
              !leftSidebarOpen ? 'justify-center px-0' : ''
            } ${!isHomeActive ? 'sp-hover' : ''}`}
            style={{
              backgroundColor: isHomeActive ? 'var(--sp-active)' : undefined,
              color: isHomeActive ? 'var(--sp-text)' : 'var(--sp-text-secondary)',
              fontWeight: isHomeActive ? 500 : 400,
            }}
          >
            <SquarePen className="h-4 w-4 shrink-0" style={{ color: isHomeActive ? 'var(--sp-accent)' : undefined }} />
            {leftSidebarOpen && <span>New Chat</span>}
          </button>

          {/* 2. Explore */}
          <button
            type="button"
            data-tour="explore"
            onClick={() => {
              setActiveView('explore');
              closeMobile();
            }}
            title="Explore"
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
              !leftSidebarOpen ? 'justify-center px-0' : ''
            } ${activeView !== 'explore' ? 'sp-hover' : ''}`}
            style={{
              backgroundColor: activeView === 'explore' ? 'var(--sp-active)' : undefined,
              color: activeView === 'explore' ? 'var(--sp-text)' : 'var(--sp-text-secondary)',
              fontWeight: activeView === 'explore' ? 500 : 400,
            }}
          >
            <Compass className="h-4 w-4 shrink-0" style={{ color: activeView === 'explore' ? 'var(--sp-accent)' : undefined }} />
            {leftSidebarOpen && <span>Explore</span>}
          </button>

          {/* 3. Projects */}
          <button
            type="button"
            data-tour="projects"
            onClick={() => {
              setActiveView('projects');
              closeMobile();
            }}
            title="Projects"
            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
              !leftSidebarOpen ? 'justify-center px-0' : ''
            } ${activeView !== 'projects' ? 'sp-hover' : ''}`}
            style={{
              backgroundColor: activeView === 'projects' ? 'var(--sp-active)' : undefined,
              color: activeView === 'projects' ? 'var(--sp-text)' : 'var(--sp-text-secondary)',
              fontWeight: activeView === 'projects' ? 500 : 400,
            }}
          >
            <FolderOpen className="h-4 w-4 shrink-0" style={{ color: activeView === 'projects' ? 'var(--sp-accent)' : undefined }} />
            {leftSidebarOpen && <span>Projects</span>}
          </button>
        </nav>

        {/* 4. Recent Chats */}
        <div
          className="mt-2 flex-1 overflow-y-auto border-t px-2.5 py-3"
          style={{ borderColor: 'var(--sp-border)' }}
        >
          {leftSidebarOpen && (
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-medium tracking-wider uppercase" style={{ color: 'var(--sp-text-muted)' }}>
                Recent Chats
              </span>
              {conversations.length > 0 && !searchOpen && (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search recent chats"
                  className="sp-hover flex h-6 w-6 items-center justify-center rounded-md"
                  style={{ color: 'var(--sp-text-muted)' }}
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {leftSidebarOpen && searchOpen && (
            <div
              className="mb-2 flex items-center gap-2 rounded-lg border px-2.5 py-1.5"
              style={{ backgroundColor: 'var(--sp-elevated-solid)', borderColor: 'var(--sp-border-strong)' }}
            >
              <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sp-text-muted)' }} />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats..."
                className="w-full bg-transparent text-xs focus:outline-none"
                style={{ color: 'var(--sp-text)' }}
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                aria-label="Close search"
                className="p-0.5"
                style={{ color: 'var(--sp-text-muted)' }}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {filteredConversations.length === 0 ? (
            leftSidebarOpen && (
              <p className="px-2 py-2 text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                {searchQuery.trim() ? 'No matching chats.' : 'No conversations yet.'}
              </p>
            )
          ) : (
            <ul className="space-y-0.5">
              {filteredConversations.map((conv) => {
                const isActive = activeView === 'chat' && conv.id === activeConversationId;
                const isRenaming = renamingId === conv.id;
                const isMenuOpen = menuOpenId === conv.id;

                return (
                  <li key={conv.id} className="group relative">
                    {isRenaming && leftSidebarOpen ? (
                      <div
                        className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5"
                        style={{ backgroundColor: 'var(--sp-elevated-solid)', borderColor: 'var(--sp-accent-border)' }}
                      >
                        <input
                          ref={renameInputRef}
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(conv.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          onBlur={() => commitRename(conv.id)}
                          className="min-w-0 flex-1 bg-transparent text-[13px] focus:outline-none"
                          style={{ color: 'var(--sp-text)' }}
                        />
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            commitRename(conv.id);
                          }}
                          aria-label="Save name"
                          className="p-0.5"
                          style={{ color: 'var(--sp-accent)' }}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="relative flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            selectConversation(conv.id);
                            closeMobile();
                          }}
                          title={conv.title}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                            !leftSidebarOpen ? 'justify-center px-0' : 'pr-8'
                          } ${!isActive ? 'sp-hover' : ''}`}
                          style={{
                            backgroundColor: isActive ? 'var(--sp-active)' : undefined,
                            color: isActive ? 'var(--sp-text)' : 'var(--sp-text-secondary)',
                            fontWeight: isActive ? 500 : 400,
                          }}
                        >
                          {!leftSidebarOpen && <MessageSquare className="h-4 w-4 shrink-0" />}
                          {leftSidebarOpen && <span className="truncate">{conv.title}</span>}
                        </button>

                        {leftSidebarOpen && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuOpenId(isMenuOpen ? null : conv.id);
                            }}
                            aria-label={`More actions for ${conv.title}`}
                            className={`absolute right-1.5 flex h-6 w-6 items-center justify-center rounded-md transition-opacity ${
                              isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                            } sp-hover`}
                            style={{ color: 'var(--sp-text-muted)' }}
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {isMenuOpen && leftSidebarOpen && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="animate-fade-in absolute right-1 top-8 z-50 w-32 overflow-hidden rounded-xl border py-1"
                        style={{
                          backgroundColor: 'var(--sp-elevated-solid)',
                          borderColor: 'var(--sp-border-strong)',
                          boxShadow: 'var(--sp-shadow-sm)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            setRenameValue(conv.title);
                            setRenamingId(conv.id);
                          }}
                          className="sp-hover flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs"
                          style={{ color: 'var(--sp-text)' }}
                        >
                          <Pencil className="h-3.5 w-3.5" style={{ color: 'var(--sp-text-muted)' }} />
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            deleteConversation(conv.id);
                          }}
                          className="sp-hover flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs"
                          style={{ color: 'var(--sp-danger)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 5. MySpace (single canonical entry for Profile + Settings + Account Actions) */}
        <div className="shrink-0 border-t p-2.5" style={{ borderColor: 'var(--sp-border)' }}>
          <button
            type="button"
            data-tour="profile-avatar"
            onClick={() => {
              setActiveView('profile');
              closeMobile();
            }}
            title="MySpace"
            className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-2 transition-colors ${
              !leftSidebarOpen ? 'justify-center px-0' : ''
            } ${!isMySpaceActive ? 'sp-hover' : ''}`}
            style={{
              backgroundColor: isMySpaceActive ? 'var(--sp-active)' : undefined,
            }}
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-8 w-8 shrink-0 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold uppercase"
                style={{
                  backgroundColor: 'var(--sp-accent-soft)',
                  borderColor: 'var(--sp-accent-border)',
                  color: 'var(--sp-text)',
                }}
              >
                {user ? user.name.slice(0, 1) : <User className="h-4 w-4" />}
              </div>
            )}
            {leftSidebarOpen && (
              <div className="min-w-0 flex-1 text-left leading-tight">
                <p className="truncate text-[13px] font-medium" style={{ color: 'var(--sp-text)' }}>
                  {user ? user.name : 'MySpace'}
                </p>
                <p className="truncate text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                  {user ? (isGuest ? 'Guest · MySpace' : 'MySpace') : 'Profile & Settings'}
                </p>
              </div>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
