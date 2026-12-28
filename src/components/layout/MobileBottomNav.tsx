import { Compass, FolderOpen, MessageSquare, SquarePen, User } from 'lucide-react';
import { useStudio } from '../../state/StudioContext';

export function MobileBottomNav() {
  const {
    activeView,
    activeConversationId,
    setActiveView,
    createNewConversation,
    setLeftSidebarOpen,
  } = useStudio();

  const items = [
    {
      id: 'home',
      tourId: 'mobile-new-chat',
      label: 'New Chat',
      icon: SquarePen,
      active: activeView === 'chat' && !activeConversationId,
      onClick: () => createNewConversation(),
    },
    {
      id: 'explore',
      tourId: 'mobile-explore',
      label: 'Explore',
      icon: Compass,
      active: activeView === 'explore',
      onClick: () => {
        setActiveView('explore');
      },
    },
    {
      id: 'projects',
      tourId: 'mobile-projects',
      label: 'Projects',
      icon: FolderOpen,
      active: activeView === 'projects',
      onClick: () => setActiveView('projects'),
    },
    {
      id: 'chats',
      tourId: 'mobile-chats',
      label: 'Chats',
      icon: MessageSquare,
      active: activeView === 'chat' && Boolean(activeConversationId),
      onClick: () => setLeftSidebarOpen(true),
    },
    {
      id: 'myspace',
      tourId: 'mobile-profile-avatar',
      label: 'MySpace',
      icon: User,
      active: activeView === 'profile' || activeView === 'settings',
      onClick: () => setActiveView('profile'),
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="relative z-30 flex shrink-0 items-center justify-around border-t px-1 pt-1.5 md:hidden"
      style={{
        backgroundColor: 'var(--sp-surface)',
        borderColor: 'var(--sp-border)',
        paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))',
      }}
    >
      {items.map(({ id, tourId, label, icon: Icon, active, onClick }) => (
        <button
          key={id}
          type="button"
          data-tour={tourId}
          onClick={onClick}
          className="flex min-w-[54px] flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] font-medium transition-colors"
          style={{ color: active ? 'var(--sp-accent)' : 'var(--sp-text-muted)' }}
        >
          <Icon className="h-[18px] w-[18px]" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
