import { useEffect, useRef } from 'react';
import { useStudio } from '../../state/StudioContext';
import { MessageItem } from './MessageItem';

export function MessageList() {
  const { activeConversation, isSending } = useStudio();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const messages = activeConversation?.messages ?? [];
  const lastContent = messages[messages.length - 1]?.content ?? '';
  const lastMediaCount = messages[messages.length - 1]?.mediaResults?.length ?? 0;

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom < 260 || isSending) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, lastContent, lastMediaCount, isSending]);

  return (
    <div
      ref={scrollContainerRef}
      className="flex-1 overflow-y-auto px-4 py-6 sm:px-8"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        {messages.map((msg) => (
          <MessageItem key={msg.id} message={msg} />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
