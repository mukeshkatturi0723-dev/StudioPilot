import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Compass,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { getFriendlyModelName } from '../../data/suggestions';
import { useStudio } from '../../state/StudioContext';
import type { ChatMessage, PendingInputRequest } from '../../types/studio';
import { StudioMark } from '../brand/StudioLogo';
import { AttachmentPreview } from '../workspace/AttachmentPreview';
import { MediaResultCard } from '../workspace/MediaResultCard';

/** Renders lightweight inline **bold** and *italic* formatting cleanly. */
function FormattedReplyText({ text }: { text: string }) {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.startsWith('**') && tok.endsWith('**')) {
          return (
            <strong key={i} className="font-semibold" style={{ color: 'var(--sp-text)' }}>
              {tok.slice(2, -2)}
            </strong>
          );
        }
        if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
          return (
            <em key={i} className="italic" style={{ color: 'var(--sp-text)' }}>
              {tok.slice(1, -1)}
            </em>
          );
        }
        return <span key={i}>{tok}</span>;
      })}
    </>
  );
}

interface MessageItemProps {
  message: ChatMessage;
}

function PendingInputCard({
  request,
  messageId,
  responseId,
}: {
  request: PendingInputRequest;
  messageId: string;
  responseId: string;
}) {
  const { submitPendingAnswer, isSending } = useStudio();
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>({});
  const [freeText, setFreeText] = useState<Record<string, string>>({});

  if (request.kind === 'approval') {
    return (
      <div
        className="w-full rounded-xl border p-4"
        style={{
          backgroundColor: 'var(--sp-accent-soft)',
          borderColor: 'var(--sp-accent-border)',
        }}
      >
        <p className="text-xs font-medium" style={{ color: 'var(--sp-accent)' }}>
          Confirmation needed
        </p>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--sp-text)' }}>
          {request.prompt}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isSending}
            onClick={() =>
              void submitPendingAnswer(messageId, responseId, request.id, {
                kind: 'approval',
                decision: 'approve',
              })
            }
            className="sp-accent-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            Approve
          </button>
          <button
            type="button"
            disabled={isSending}
            onClick={() =>
              void submitPendingAnswer(messageId, responseId, request.id, {
                kind: 'approval',
                decision: 'reject',
              })
            }
            className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium disabled:opacity-50"
            style={{
              borderColor: 'var(--sp-border-strong)',
              color: 'var(--sp-text-secondary)',
            }}
          >
            <X className="h-3.5 w-3.5" />
            Decline
          </button>
        </div>
      </div>
    );
  }

  const toggleOption = (qId: string, optId: string, multiple: boolean) => {
    setSelectedOptions((prev) => {
      const current = prev[qId] ?? [];
      if (!multiple) return { ...prev, [qId]: [optId] };
      return {
        ...prev,
        [qId]: current.includes(optId)
          ? current.filter((id) => id !== optId)
          : [...current, optId],
      };
    });
  };

  const handleSubmit = () => {
    const answers = request.questions.map((q) => ({
      question_id: q.id,
      selected_option_ids: selectedOptions[q.id] ?? [],
      ...(freeText[q.id]?.trim() ? { text: freeText[q.id].trim() } : {}),
    }));
    void submitPendingAnswer(messageId, responseId, request.id, {
      kind: 'answers',
      answers,
    });
  };

  return (
    <div
      className="w-full space-y-3 rounded-xl border p-4"
      style={{
        backgroundColor: 'var(--sp-surface)',
        borderColor: 'var(--sp-accent-border)',
      }}
    >
      <p className="text-sm font-medium" style={{ color: 'var(--sp-text)' }}>
        {request.prompt}
      </p>
      {request.questions.map((q) => (
        <div key={q.id} className="space-y-2">
          <p className="text-xs font-medium" style={{ color: 'var(--sp-text-secondary)' }}>
            {q.text}
          </p>
          {q.options.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {q.options.map((opt) => {
                const active = (selectedOptions[q.id] ?? []).includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleOption(q.id, opt.id, q.multiple)}
                    className="rounded-lg border px-2.5 py-1 text-xs transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--sp-accent-soft)' : 'var(--sp-elevated)',
                      borderColor: active ? 'var(--sp-accent-border)' : 'var(--sp-border)',
                      color: active ? 'var(--sp-accent)' : 'var(--sp-text-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
          {q.allow_text && (
            <input
              type="text"
              value={freeText[q.id] ?? ''}
              onChange={(e) => setFreeText((prev) => ({ ...prev, [q.id]: e.target.value }))}
              placeholder="Add details..."
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--sp-elevated)',
                borderColor: 'var(--sp-border)',
                color: 'var(--sp-text)',
              }}
            />
          )}
        </div>
      ))}
      <button
        type="button"
        disabled={isSending}
        onClick={handleSubmit}
        className="sp-accent-btn rounded-lg px-3.5 py-1.5 text-xs font-medium disabled:opacity-50"
      >
        Continue
      </button>
    </div>
  );
}

export function MessageItem({ message }: MessageItemProps) {
  const { sendMessage, isSending, setActiveView } = useStudio();
  const [warningsDismissed, setWarningsDismissed] = useState(false);
  const isUser = message.role === 'user';
  const formattedTime = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (isUser) {
    return (
      <div className="animate-fade-slide-up flex flex-col items-end gap-2">
        {message.editSourceUrl && (
          <div
            className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-[11px]"
            style={{
              backgroundColor: 'var(--sp-subtle)',
              color: 'var(--sp-text-muted)',
            }}
          >
            <img
              src={message.editSourceUrl}
              alt="Edited source"
              className="h-5 w-5 rounded object-cover"
            />
            <span>Edited from previous image</span>
          </div>
        )}

        {message.attachments && message.attachments.length > 0 && (
          <AttachmentPreview attachments={message.attachments} compact />
        )}

        <div
          className="max-w-[82%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed"
          style={{
            backgroundColor: 'var(--sp-subtle)',
            color: 'var(--sp-text)',
          }}
        >
          <p className="whitespace-pre-wrap">{message.content}</p>
        </div>

        <time
          dateTime={message.timestamp}
          className="px-1 text-[11px]"
          style={{ color: 'var(--sp-text-muted)' }}
        >
          {formattedTime}
        </time>
      </div>
    );
  }

  const friendlyModel = message.modelUsed ? getFriendlyModelName(message.modelUsed) : null;
  const hasMedia = Boolean(message.mediaResults && message.mediaResults.length > 0);

  return (
    <div className="animate-fade-slide-up flex items-start gap-3.5">
      <div className="mt-0.5 shrink-0" style={{ color: 'var(--sp-text)' }}>
        <StudioMark className="h-6 w-6 opacity-80" />
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        {/* Compact header / status */}
        <div
          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs"
          style={{ color: 'var(--sp-text-muted)' }}
        >
          <span className="font-medium" style={{ color: 'var(--sp-text)' }}>
            StudioPilot
          </span>
          {friendlyModel && (
            <>
              <span>·</span>
              <span>{friendlyModel}</span>
            </>
          )}
          <span>·</span>
          <time dateTime={message.timestamp}>{formattedTime}</time>
          {message.status === 'sending' && (
            <Loader2
              className="h-3.5 w-3.5 animate-spin"
              style={{ color: 'var(--sp-accent)' }}
            />
          )}
        </div>

        {/* Message text */}
        {message.status === 'error' ? (
          <div
            className="inline-flex max-w-full flex-col gap-2.5 rounded-xl border px-3.5 py-3 text-sm leading-relaxed"
            style={{
              backgroundColor: 'var(--sp-danger-soft)',
              borderColor: 'transparent',
              color: 'var(--sp-danger)',
            }}
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="whitespace-pre-wrap">{message.content}</p>
            </div>
            {message.retryPrompt && (
              <div>
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendMessage(message.retryPrompt)}
                  className="sp-hover inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                  style={{
                    borderColor: 'var(--sp-danger)',
                    color: 'var(--sp-danger)',
                  }}
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              </div>
            )}
          </div>
        ) : (
          <p
            className={`whitespace-pre-wrap text-sm leading-relaxed ${
              message.status === 'sending' ? 'animate-pulse-soft' : ''
            }`}
            style={{
              color: hasMedia ? 'var(--sp-text-secondary)' : 'var(--sp-text)',
            }}
          >
            <FormattedReplyText text={message.content} />
          </p>
        )}

        {/* Quick creative actions under conversational/brainstorming replies */}
        {message.status === 'done' &&
          !hasMedia &&
          (message.intent === 'general_chat' ||
            message.intent === 'brainstorming' ||
            message.intent === 'prompt_improvement' ||
            message.intent === 'template_discovery' ||
            (message.suggestedTemplates && message.suggestedTemplates.length > 0)) && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setActiveView('explore');
                }}
                className="sp-hover inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  borderColor: 'var(--sp-border-strong)',
                  backgroundColor: 'var(--sp-elevated)',
                  color: 'var(--sp-text)',
                }}
              >
                <Compass className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
                Explore Templates
              </button>
            </div>
          )}

        {/* Compact honest generation-in-progress card (zero fake percentages) */}
        {message.status === 'sending' && !hasMedia && (() => {
          const lower = message.content.toLowerCase();
          const activeStage = lower.includes('understanding')
            ? 0
            : lower.includes('preparing') || lower.includes('creating') || lower.includes('refining')
              ? 1
              : 2;
          const stages = ['Planning request', 'Queued', 'Rendering image'];
          return (
            <div
              className="sp-glass w-full max-w-md space-y-3 rounded-2xl border p-4"
              style={{ borderColor: 'var(--sp-border)' }}
            >
              <div className="flex items-center gap-2.5">
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin"
                  style={{ color: 'var(--sp-accent)' }}
                />
                <span className="truncate text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
                  {friendlyModel ? `Generating with ${friendlyModel}` : message.content}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {stages.map((label, idx) => {
                  const done = idx < activeStage;
                  const current = idx === activeStage;
                  return (
                    <div key={label} className="flex flex-1 flex-col gap-1.5">
                      <div
                        className={`h-1 w-full rounded-full transition-colors ${
                          current ? 'animate-pulse-soft' : ''
                        }`}
                        style={{
                          backgroundColor: done || current ? 'var(--sp-accent)' : 'var(--sp-subtle)',
                          opacity: done ? 1 : current ? 0.85 : 0.6,
                        }}
                      />
                      <span
                        className="truncate text-[10px]"
                        style={{
                          color: done || current ? 'var(--sp-text-secondary)' : 'var(--sp-text-muted)',
                        }}
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Subtle collapsible Original vs Enhanced prompt + Model rationale */}
        {(message.plannedPrompt || message.selectionReason) && message.status === 'done' && (
          <details className="group max-w-2xl text-[11px]">
            <summary
              className="inline-flex cursor-pointer list-none items-center gap-1.5 font-medium select-none hover:opacity-80"
              style={{ color: 'var(--sp-text-muted)' }}
            >
              <Sparkles className="h-3 w-3" style={{ color: 'var(--sp-accent)' }} />
              {message.plannedPrompt ? 'Original vs Enhanced prompt' : 'Model selection note'}
            </summary>
            <div
              className="mt-1.5 space-y-2 rounded-xl border p-3 leading-relaxed"
              style={{
                backgroundColor: 'var(--sp-surface)',
                borderColor: 'var(--sp-border)',
                color: 'var(--sp-text-secondary)',
              }}
            >
              {message.selectionReason && (
                <p>
                  <strong style={{ color: 'var(--sp-text)' }}>Routing: </strong>
                  {message.selectionReason}
                </p>
              )}
              {message.originalPrompt && message.plannedPrompt && (
                <p>
                  <strong style={{ color: 'var(--sp-text)' }}>Original: </strong>
                  {message.originalPrompt}
                </p>
              )}
              {message.plannedPrompt && (
                <p>
                  <strong style={{ color: 'var(--sp-accent)' }}>Enhanced: </strong>
                  {message.plannedPrompt}
                </p>
              )}
            </div>
          </details>
        )}

        {/* Warnings */}
        {!warningsDismissed && message.warnings && message.warnings.length > 0 && (
          <div
            className="flex items-start justify-between gap-2 rounded-lg px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--sp-warning-soft)',
              color: 'var(--sp-warning)',
            }}
          >
            <div className="space-y-1">
              {message.warnings.map((w, idx) => (
                <p key={idx}>{w}</p>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setWarningsDismissed(true)}
              aria-label="Dismiss notice"
              title="Dismiss"
              className="mt-0.5 shrink-0 rounded p-0.5 opacity-75 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Optional Agent SDK pending inputs */}
        {message.pendingInputs &&
          message.pendingInputs.length > 0 &&
          message.responseId && (
            <div className="space-y-2">
              {message.pendingInputs.map((req) => (
                <PendingInputCard
                  key={req.id}
                  request={req}
                  messageId={message.id}
                  responseId={message.responseId!}
                />
              ))}
            </div>
          )}

        {/* Artwork results */}
        {hasMedia && (
          <div className="grid grid-cols-1 gap-4 pt-1">
            {message.mediaResults!.map((result) => (
              <MediaResultCard key={result.id} result={result} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
