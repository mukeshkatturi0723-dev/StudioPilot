import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ArrowUp,
  Compass,
  FolderOpen,
  Maximize2,
  Palette,
  Plus,
  Sparkles,
  SquarePen,
  User,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useStudio } from '../../state/StudioContext';

interface TourStep {
  id: string;
  icon: LucideIcon;
  selector: string;
  mobileSelector?: string;
  title: string;
  description: string;
  view?: 'chat' | 'settings';
  needsSidebar?: boolean;
  preferredSide?: 'right' | 'left' | 'top' | 'bottom';
  mobilePreferredSide?: 'right' | 'left' | 'top' | 'bottom';
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'home',
    icon: SquarePen,
    selector: '[data-tour="new-chat"]',
    mobileSelector: '[data-tour="mobile-new-chat"]',
    title: 'New Chat',
    description: 'Start a fresh creative conversation whenever you want to explore a new concept.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
    mobilePreferredSide: 'top',
  },
  {
    id: 'explore',
    icon: Compass,
    selector: '[data-tour="explore"]',
    mobileSelector: '[data-tour="mobile-explore"]',
    title: 'Explore Templates',
    description: 'Browse curated poster templates across categories and remix any design in your own words.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
    mobilePreferredSide: 'top',
  },
  {
    id: 'projects',
    icon: FolderOpen,
    selector: '[data-tour="projects"]',
    mobileSelector: '[data-tour="mobile-projects"]',
    title: 'Projects',
    description: 'Group related artwork into focused collections for campaigns, festivals, or clients.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
    mobilePreferredSide: 'top',
  },
  {
    id: 'attach',
    icon: Plus,
    selector: '[data-tour="composer-attach"]',
    title: 'Reference Images',
    description: 'Upload or paste reference photos to edit, restyle, or build upon existing visuals.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    id: 'model',
    icon: Sparkles,
    selector: '[data-tour="composer-model"]',
    title: 'Smart Model Routing',
    description: 'Auto Smart Route picks the ideal AI model automatically, or choose one manually.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    id: 'ratio',
    icon: Maximize2,
    selector: '[data-tour="composer-ratio"]',
    title: 'Aspect Ratio',
    description: 'Switch between 1:1, 4:5, 16:9, 9:16, and more to match your exact format.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    id: 'generate',
    icon: ArrowUp,
    selector: '[data-tour="composer-generate"]',
    title: 'Generate & Edit',
    description: 'Tap Generate (or press Enter) to create with live progress, then refine in chat.',
    view: 'chat',
    preferredSide: 'top',
  },
  {
    id: 'myspace',
    icon: User,
    selector: '[data-tour="profile-avatar"]',
    mobileSelector: '[data-tour="mobile-profile-avatar"]',
    title: 'MySpace & Profile',
    description: 'Access your profile, creations gallery, theme settings, and account actions anytime.',
    view: 'chat',
    needsSidebar: true,
    preferredSide: 'right',
    mobilePreferredSide: 'top',
  },
  {
    id: 'appearance',
    icon: Palette,
    selector: '[data-tour="appearance-settings"]',
    title: 'Appearance & Ambient Snow',
    description: 'Switch between Dark, Light, and System themes, or toggle subtle ambient snow.',
    view: 'settings',
    preferredSide: 'bottom',
    mobilePreferredSide: 'top',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

type PlacementSide = 'top' | 'bottom' | 'left' | 'right' | 'center';

const TOOLTIP_WIDTH = 320;
const TOOLTIP_MARGIN = 14;
const VIEWPORT_PAD = 12;
const MOBILE_BREAKPOINT = 768;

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
  const [tooltipSize, setTooltipSize] = useState({ width: TOOLTIP_WIDTH, height: 200 });
  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  const step = TOUR_STEPS[stepIndex];
  const StepIcon = step.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const isMobile = viewport.width < MOBILE_BREAKPOINT;

  const handleFinish = useCallback(() => {
    setStepIndex(0);
    setTargetRect(null);
    completeOnboarding();
  }, [completeOnboarding]);

  // Sync view & sidebar state for the active step on mobile, tablet, and desktop
  useEffect(() => {
    if (!onboardingOpen) return;
    if (step.view === 'settings') {
      setActiveView('settings');
    } else if (step.view === 'chat') {
      createNewConversation();
    }

    const mobileNow = window.innerWidth < MOBILE_BREAKPOINT;
    if (mobileNow) {
      setLeftSidebarOpen(false);
    } else if (step.needsSidebar) {
      setLeftSidebarOpen(true);
    } else if (window.innerWidth < 1024) {
      setLeftSidebarOpen(false);
    }
  }, [onboardingOpen, stepIndex, step.view, step.needsSidebar, setActiveView, setLeftSidebarOpen, createNewConversation]);

  const measureTarget = useCallback(() => {
    if (!onboardingOpen) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ width: vw, height: vh });

    const useMobileSelector = vw < MOBILE_BREAKPOINT && Boolean(step.mobileSelector);
    const activeSelector = useMobileSelector ? step.mobileSelector! : step.selector;
    const el = document.querySelector(activeSelector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }

    let r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      return;
    }

    if (r.top < 16 || r.bottom > vh - 16) {
      el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      r = el.getBoundingClientRect();
    }

    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [onboardingOpen, step.mobileSelector, step.selector]);

  useLayoutEffect(() => {
    if (!onboardingOpen) return;
    let rafId = 0;
    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measureTarget);
    };

    const t1 = window.setTimeout(scheduleMeasure, 60);
    const t2 = window.setTimeout(scheduleMeasure, 260);
    const t3 = window.setTimeout(scheduleMeasure, 480);

    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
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

  const computeTooltipPosition = (): {
    top: number;
    left: number;
    width: number;
    placement: PlacementSide;
    arrowOffset: number;
  } => {
    const width = Math.min(TOOLTIP_WIDTH, viewport.width - VIEWPORT_PAD * 2);
    const height = tooltipSize.height;

    if (!targetRect) {
      return {
        width,
        left: Math.max(VIEWPORT_PAD, (viewport.width - width) / 2),
        top: Math.max(VIEWPORT_PAD, (viewport.height - height) / 2),
        placement: 'center',
        arrowOffset: width / 2,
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
    let placement: PlacementSide = 'bottom';

    const side = (isMobile && step.mobilePreferredSide) || step.preferredSide || 'bottom';

    if (side === 'right' && tRight + TOOLTIP_MARGIN + width <= viewport.width - VIEWPORT_PAD) {
      left = tRight + TOOLTIP_MARGIN;
      top = centerY - height / 2;
      placement = 'right';
    } else if (side === 'left' && tLeft - TOOLTIP_MARGIN - width >= VIEWPORT_PAD) {
      left = tLeft - TOOLTIP_MARGIN - width;
      top = centerY - height / 2;
      placement = 'left';
    } else if (side === 'top' && tTop - TOOLTIP_MARGIN - height >= VIEWPORT_PAD) {
      left = centerX - width / 2;
      top = tTop - TOOLTIP_MARGIN - height;
      placement = 'top';
    } else if (tBottom + TOOLTIP_MARGIN + height <= viewport.height - VIEWPORT_PAD) {
      left = centerX - width / 2;
      top = tBottom + TOOLTIP_MARGIN;
      placement = 'bottom';
    } else if (tTop - TOOLTIP_MARGIN - height >= VIEWPORT_PAD) {
      left = centerX - width / 2;
      top = tTop - TOOLTIP_MARGIN - height;
      placement = 'top';
    } else {
      left = (viewport.width - width) / 2;
      top = VIEWPORT_PAD;
      placement = 'center';
    }

    left = Math.max(VIEWPORT_PAD, Math.min(left, viewport.width - width - VIEWPORT_PAD));
    top = Math.max(VIEWPORT_PAD, Math.min(top, viewport.height - height - VIEWPORT_PAD));

    const arrowOffset =
      placement === 'top' || placement === 'bottom'
        ? Math.max(18, Math.min(centerX - left, width - 18))
        : Math.max(18, Math.min(centerY - top, height - 18));

    return { top, left, width, placement, arrowOffset };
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
      {targetRect ? (
        <>
          <div
            className="fixed inset-0"
            onClick={handleFinish}
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="animate-tour-beacon pointer-events-none fixed rounded-xl transition-all duration-200"
            style={{
              top: Math.max(0, targetRect.top - spotPad),
              left: Math.max(0, targetRect.left - spotPad),
              width: targetRect.width + spotPad * 2,
              height: targetRect.height + spotPad * 2,
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 backdrop-blur-[2px]"
          style={{ backgroundColor: 'rgba(4, 5, 10, 0.72)' }}
          onClick={handleFinish}
        />
      )}

      {/* Advanced tooltip card with icon badge, directional arrow, and clickable step progress */}
      <div
        key={step.id}
        ref={tooltipRefCallback}
        className="animate-fade-slide-up fixed rounded-2xl border p-5 transition-all duration-200"
        style={{
          top: pos.top,
          left: pos.left,
          width: pos.width,
          backgroundColor: 'var(--sp-elevated)',
          borderColor: 'var(--sp-border-strong)',
          boxShadow: 'var(--sp-shadow-lg)',
        }}
      >
        {pos.placement === 'top' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[6px] h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b border-r"
            style={{
              left: pos.arrowOffset,
              backgroundColor: 'var(--sp-elevated)',
              borderColor: 'var(--sp-border-strong)',
            }}
          />
        )}
        {pos.placement === 'bottom' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[6px] h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-l border-t"
            style={{
              left: pos.arrowOffset,
              backgroundColor: 'var(--sp-elevated)',
              borderColor: 'var(--sp-border-strong)',
            }}
          />
        )}
        {pos.placement === 'right' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[6px] h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-b border-l"
            style={{
              top: pos.arrowOffset,
              backgroundColor: 'var(--sp-elevated)',
              borderColor: 'var(--sp-border-strong)',
            }}
          />
        )}
        {pos.placement === 'left' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[6px] h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-r border-t"
            style={{
              top: pos.arrowOffset,
              backgroundColor: 'var(--sp-elevated)',
              borderColor: 'var(--sp-border-strong)',
            }}
          />
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: 'var(--sp-accent-soft)',
                borderColor: 'var(--sp-accent-border)',
                color: 'var(--sp-accent)',
              }}
            >
              <StepIcon className="h-3.5 w-3.5" />
            </span>
            <span
              className="text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--sp-accent)' }}
            >
              Step {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
          </div>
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
          className="mt-3 text-base font-semibold tracking-tight"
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

        {/* Clickable step progress bar */}
        <div className="mt-4 flex items-center gap-1" role="tablist" aria-label="Tour steps">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Jump to step ${idx + 1}: ${s.title}`}
              className="h-1.5 flex-1 rounded-full transition-all"
              style={{
                backgroundColor:
                  idx === stepIndex
                    ? 'var(--sp-accent)'
                    : idx < stepIndex
                      ? 'var(--sp-accent-border)'
                      : 'var(--sp-border-strong)',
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
            Skip tour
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
