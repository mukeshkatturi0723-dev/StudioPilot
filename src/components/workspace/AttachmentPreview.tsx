import { AlertCircle, CheckCircle2, Image as ImageIcon, Loader2, X } from 'lucide-react';
import type { Attachment } from '../../types/studio';

interface AttachmentPreviewProps {
  attachments: Attachment[];
  onRemove?: (id: string) => void;
  compact?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentPreview({
  attachments,
  onRemove,
  compact = false,
}: AttachmentPreviewProps) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {attachments.map((att) => (
        <div
          key={att.id}
          className={`flex items-center gap-2 rounded-lg border pr-2 ${
            compact ? 'p-1' : 'p-1.5'
          }`}
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-border)',
          }}
        >
          <div
            className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md ${
              compact ? 'h-8 w-8' : 'h-10 w-10'
            }`}
            style={{ backgroundColor: 'var(--sp-subtle)' }}
          >
            {att.previewUrl ? (
              <img
                src={att.previewUrl}
                alt={att.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon className="h-4 w-4" style={{ color: 'var(--sp-text-muted)' }} />
            )}
          </div>

          <div className="min-w-0 max-w-[140px]">
            <p className="truncate text-xs font-medium" style={{ color: 'var(--sp-text)' }}>
              {att.name}
            </p>
            <div
              className="flex items-center gap-1 text-[10px]"
              style={{ color: 'var(--sp-text-muted)' }}
            >
              <span>{formatBytes(att.sizeBytes)}</span>
              {att.uploadStatus === 'uploading' && (
                <Loader2 className="h-3 w-3 animate-spin" style={{ color: 'var(--sp-accent)' }} />
              )}
              {att.uploadStatus === 'uploaded' && (
                <CheckCircle2 className="h-3 w-3" style={{ color: 'var(--sp-success)' }} />
              )}
              {att.uploadStatus === 'error' && (
                <span title={att.uploadError ?? 'Upload failed'}>
                  <AlertCircle className="h-3 w-3" style={{ color: 'var(--sp-danger)' }} />
                </span>
              )}
            </div>
          </div>

          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(att.id)}
              aria-label={`Remove ${att.name}`}
              className="sp-hover flex h-5 w-5 items-center justify-center rounded transition-colors"
              style={{ color: 'var(--sp-text-muted)' }}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
