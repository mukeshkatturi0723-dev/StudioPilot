import { CheckCircle2, Download, Laptop, Share, Smartphone, X } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { useStudio } from '../../state/StudioContext';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
}

export function InstallAppModal({ open, onClose }: InstallAppModalProps) {
  const pwa = usePwaInstall();
  const { showToast } = useStudio();

  if (!open) return null;

  const handleInstall = async () => {
    const ok = await pwa.promptInstall();
    if (ok) {
      showToast('StudioPilot installed as a web app.', 'success');
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install StudioPilot"
      onClick={onClose}
      className="animate-fade-in fixed inset-0 z-[60] flex items-center justify-center p-4 backdrop-blur-md"
      style={{ backgroundColor: 'var(--sp-overlay)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-5 rounded-2xl border p-6"
        style={{
          backgroundColor: 'var(--sp-elevated-solid)',
          borderColor: 'var(--sp-border-strong)',
          boxShadow: 'var(--sp-shadow-lg)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--sp-text)' }}>
              Install StudioPilot
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
              Use StudioPilot as a fast, standalone Progressive Web App on desktop, Android, or iOS.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="sp-hover flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ color: 'var(--sp-text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {pwa.isInstalled ? (
          <div
            className="flex items-center gap-2.5 rounded-xl p-4 text-xs font-medium"
            style={{
              backgroundColor: 'var(--sp-success-soft)',
              color: 'var(--sp-success)',
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>StudioPilot is already installed on this device.</span>
          </div>
        ) : (
          <>
            {pwa.canInstall && (
              <button
                type="button"
                onClick={() => void handleInstall()}
                className="sp-accent-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
              >
                <Download className="h-4 w-4" />
                Install Now
              </button>
            )}

            <div className="space-y-3 text-xs">
              <div
                className="flex items-start gap-3 rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-border)',
                }}
              >
                <Laptop className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--sp-accent)' }} />
                <div>
                  <p className="font-semibold" style={{ color: 'var(--sp-text)' }}>
                    Desktop (Chrome / Edge)
                  </p>
                  <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
                    Click the <strong style={{ color: 'var(--sp-text)' }}>Install</strong> icon on the right side of the browser address bar, or open menu → <strong style={{ color: 'var(--sp-text)' }}>Save and share → Install StudioPilot</strong>.
                  </p>
                </div>
              </div>

              <div
                className="flex items-start gap-3 rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-border)',
                }}
              >
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--sp-accent)' }} />
                <div>
                  <p className="font-semibold" style={{ color: 'var(--sp-text)' }}>
                    Android (Chrome)
                  </p>
                  <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
                    Tap the three-dot menu (⋮) and select <strong style={{ color: 'var(--sp-text)' }}>Add to Home screen</strong> or <strong style={{ color: 'var(--sp-text)' }}>Install app</strong>.
                  </p>
                </div>
              </div>

              <div
                className="flex items-start gap-3 rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--sp-surface)',
                  borderColor: 'var(--sp-border)',
                }}
              >
                <Share className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--sp-accent)' }} />
                <div>
                  <p className="font-semibold" style={{ color: 'var(--sp-text)' }}>
                    iPhone & iPad (Safari)
                  </p>
                  <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
                    Tap <strong style={{ color: 'var(--sp-text)' }}>Share</strong> in Safari, scroll down, and tap <strong style={{ color: 'var(--sp-text)' }}>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
