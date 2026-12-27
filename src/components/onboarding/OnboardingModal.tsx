import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useStudio } from '../../state/StudioContext';

interface TourStep {
  selector: string;
  title: string;
  description: string;
  view?: 'chat' | 'settings';
  needsSidebar?: boolean;
  preferredSide?: 'right' | 'left' | 'top' | 'bottom';
}

const TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="new-chat"]',
    title: 'New Chat',
    description: 'Start a fresh creative conversation whenever you want to explore a new concept.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
  },
  {
    selector: '[data-tour="explore"]',
    title: 'Explore',
    description: 'Browse curated poster templates across 8 categories or open the Prompt Creator.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
  },
  {
    selector: '[data-tour="creations"]',
    title: 'Creations',
    description: 'View every generated and edited image in a searchable natural-aspect gallery.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
  },
  {
    selector: '[data-tour="projects"]',
    title: 'Projects',
    description: 'Group related artwork into focused collections for campaigns, festivals, or clients.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
  },
  {
    selector: '[data-tour="composer-attach"]',
    title: 'Attachment Button',
    description: 'Upload reference images (or drag & paste) to edit or transform existing visuals.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    selector: '[data-tour="composer-model"]',
    title: 'Model Selector',
    description: 'Auto Smart Route selects the best model automatically, or pick one of the six authorized models manually.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    selector: '[data-tour="composer-ratio"]',
    title: 'Aspect Ratio',
    description: 'Choose proportions like 1:1, 4:5, 3:4, 16:9, or 9:16 suited to your destination.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    selector: '[data-tour="composer-advanced"]',
    title: 'Advanced Settings',
    description: 'Fine-tune only the options supported by the active model, such as resolution, quality, or format.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    selector: '[data-tour="composer-generate"]',
    title: 'Generate Button',
    description: 'Click Generate (or press Enter) to create your image with live progress updates.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    selector: '[data-tour="profile-avatar"]',
    title: 'Profile Menu',
    description: 'Open your profile avatar anytime for My Profile, Settings, or Sign Out.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
  },
  {
    selector: '[data-tour="appearance-settings"]',
    title: 'Appearance & Winter Mode',
    description: 'Switch between Dark Mode and Light Mode. During winter season (Nov–Feb), toggle optional Winter Mode inside Dark Mode.',
    view: 'settings',
    preferredSide: 'bottom',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const TOOLTIP_WIDTH = 304;
const TOOLTIP_MARGIN = 14;
const VIEWPORT_PAD = 12;

export function OnboardingModal() {
  const {
    onboardingOpen,
    completeOnboarding,
    setActiveView,
    setLeftSidebarOpen,
    createNewConversation,
  } = useStudio();

  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [tooltipSize, setTooltipSize] = useState({ width: TOOLTIP_WIDTH, height: 180 });
  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const handleFinish = useCallback(() => {
    setStepIndex(0);
    setTargetRect(null);
    completeOnboarding();
  }, [completeOnboarding]);

  // Ensure the target view & sidebar state match the current tour step
  useEffect(() => {
    if (!onboardingOpen) return;
    if (step.view === 'settings') {
      setActiveView('settings');
    } else if (step.view === 'chat') {
      createNewConversation();
    }
    if (step.needsSidebar) {
      setLeftSidebarOpen(true);
    }
  }, [onboardingOpen, stepIndex, step.view, step.needsSidebar, setActiveView, setLeftSidebarOpen, createNewConversation]);

  // Measure target element rect and track window resize/scroll
  const measureTarget = useCallback(() => {
    if (!onboardingOpen) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [onboardingOpen, step.selector]);

  useLayoutEffect(() => {
    if (!onboardingOpen) return;
    const t1 = window.setTimeout(measureTarget, 80);
    const t2 = window.setTimeout(measureTarget, 280);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [onboardingOpen, stepIndex, measureTarget]);

  useEffect(() => {
    if (!onboardingOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleFinish();
      if (e.key === 'ArrowRight' && !isLast) setStepIndex((i) => i + 1);
      if (e.key === 'ArrowLeft' && !isFirst) setStepIndex((i) => i - 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onboardingOpen, handleFinish, isFirst, isLast]);

  const tooltipRefCallback = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const rect = node.getBoundingClientRect();
    setTooltipSize((prev) =>
      Math.abs(prev.height - rect.height) > 2 || Math.abs(prev.width - rect.width) > 2
        ? { width: rect.width, height: rect.height }
        : prev
    );
  }, []);

  if (!onboardingOpen) return null;

  // Smart viewport-clamped tooltip positioning
  const computeTooltipPosition = (): { top: number; left: number; width: number } => {
    const width = Math.min(TOOLTIP_WIDTH, viewport.width - VIEWPORT_PAD * 2);
    const height = tooltipSize.height;

    if (!targetRect) {
      return {
        width,
        left: Math.max(VIEWPORT_PAD, (viewport.width - width) / 2),
        top: Math.max(VIEWPORT_PAD, (viewport.height - height) / 2),
      };
    }

    const pad = 6;
    const tTop = targetRect.top - pad;
    const tLeft = targetRect.left - pad;
    const tRight = targetRect.left + targetRect.width + pad;
    const tBottom = targetRect.top + targetRect.height + pad;
    const centerX = targetRect.left + targetRect.width / 2;
    const centerY = targetRect.top + targetRect.height / 2;

    let left = centerX - width / 2;
    let top = tBottom + TOOLTIP_MARGIN;

    const side = step.preferredSide ?? 'bottom';
    if (side === 'right' && tRight + TOOLTIP_MARGIN + width <= viewport.width - VIEWPORT_PAD) {
      left = tRight + TOOLTIP_MARGIN;
      top = centerY - height / 2;
    } else if (side === 'left' && tLeft - TOOLTIP_MARGIN - width >= VIEWPORT_PAD) {
      left = tLeft - TOOLTIP_MARGIN - width;
      top = centerY - height / 2;
    } else if (side === 'top' && tTop - TOOLTIP_MARGIN - height >= VIEWPORT_PAD) {
      left = centerX - width / 2;
      top = tTop - TOOLTIP_MARGIN - height;
    } else if (tBottom + TOOLTIP_MARGIN + height <= viewport.height - VIEWPORT_PAD) {
      left = centerX - width / 2;
      top = tBottom + TOOLTIP_MARGIN;
    } else if (tTop - TOOLTIP_MARGIN - height >= VIEWPORT_PAD) {
      left = centerX - width / 2;
      top = tTop - TOOLTIP_MARGIN - height;
    } else {
      left = (viewport.width - width) / 2;
      top = viewport.height - height - VIEWPORT_PAD;
    }

    // Clamp strictly inside viewport
    left = Math.max(VIEWPORT_PAD, Math.min(left, viewport.width - width - VIEWPORT_PAD));
    top = Math.max(VIEWPORT_PAD, Math.min(top, viewport.height - height - VIEWPORT_PAD));

    return { top, left, width };
  };

  const pos = computeTooltipPosition();
  const spotPad = 6;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`StudioPilot Guided Tour: ${step.title}`}
      className="fixed inset-0 z-[70]"
    >
      {/* Dimmed backdrop with real spotlight cutout around target control */}
      {targetRect ? (
        <>
          <div
            className="fixed inset-0"
            onClick={handleFinish}
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-xl transition-all duration-200"
            style={{
              top: Math.max(0, targetRect.top - spotPad),
              left: Math.max(0, targetRect.left - spotPad),
              width: targetRect.width + spotPad * 2,
              height: targetRect.height + spotPad * 2,
              boxShadow:
                '0 0 0 9999px rgba(4, 5, 10, 0.68), 0 0 0 2px var(--sp-accent), 0 0 22px rgba(139, 92, 246, 0.35)',
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 backdrop-blur-[2px]"
          style={{ backgroundColor: 'rgba(4, 5, 10, 0.68)' }}
          onClick={handleFinish}
        />
      )}

      {/* Intelligently positioned tooltip */}
      <div
        ref={tooltipRefCallback}
        className="animate-fade-in fixed rounded-2xl border p-5 transition-all duration-200"
        style={{
          top: pos.top,
          left: pos.left,
          width: pos.width,
          backgroundColor: 'var(--sp-elevated)',
          borderColor: 'var(--sp-border-strong)',
          boxShadow: 'var(--sp-shadow-lg)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[11px] font-medium tracking-wider uppercase"
            style={{ color: 'var(--sp-accent)' }}
          >
            Step {stepIndex + 1} of {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={handleFinish}
            aria-label="Skip tour"
            className="sp-hover inline-flex h-6 w-6 items-center justify-center rounded-md"
            style={{ color: 'var(--sp-text-muted)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h2
          className="mt-2 text-base font-semibold tracking-tight"
          style={{ color: 'var(--sp-text)' }}
        >
          {step.title}
        </h2>
        <p
          className="mt-1.5 text-xs leading-relaxed"
          style={{ color: 'var(--sp-text-secondary)' }}
        >
          {step.description}
        </p>

        {/* Progress strip */}
        <div className="mt-4 flex items-center gap-1">
          {TOUR_STEPS.map((s, idx) => (
            <span
              key={s.selector}
              className="h-1 flex-1 rounded-full transition-colors"
              style={{
                backgroundColor:
                  idx <= stepIndex ? 'var(--sp-accent)' : 'var(--sp-border-strong)',
              }}
            />
          ))}
        </div>

        {/* Navigation controls */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleFinish}
            className="text-[11px] font-medium transition-opacity hover:opacity-80"
            style={{ color: 'var(--sp-text-muted)' }}
          >
            Skip
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="sp-hover rounded-lg px-2.5 py-1.5 text-xs font-medium disabled:opacity-30"
              style={{ color: 'var(--sp-text-secondary)' }}
            >
              Back
            </button>
            {isLast ? (
              <button
                type="button"
                onClick={handleFinish}
                className="sp-accent-btn rounded-lg px-3.5 py-1.5 text-xs font-medium"
              >
                Finish
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1))
                }
                className="sp-accent-btn rounded-lg px-3.5 py-1.5 text-xs font-medium"
              >
                Next
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
