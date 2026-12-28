import { useId } from 'react';

interface StudioLogoProps {
  variant?: 'mark' | 'horizontal' | 'stacked';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  subtle?: boolean;
  themeOverride?: 'dark' | 'light';
  className?: string;
}

/**
 * Permanent StudioPilot brand symbol:
 * Clean folded S-ribbon forming a forward Play triangle, paired with a crisp
 * 4-point sparkle accent in the permanent winter-inspired blue/violet-indigo palette.
 * Never displays seasonal or Christmas decorations.
 */
export function StudioMark({ className = 'h-7 w-7' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const botId = `sp-bot-${uid}`;
  const topId = `sp-top-${uid}`;
  const midId = `sp-mid-${uid}`;
  const starId = `sp-star-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      shapeRendering="geometricPrecision"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={botId} x1="10" y1="54" x2="44" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="50%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={topId} x1="8" y1="10" x2="52" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="35%" stopColor="#7FAEFD" />
          <stop offset="72%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={midId} x1="10" y1="22" x2="46" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="65%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={starId} x1="43" y1="4" x2="57" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
      </defs>

      <path
        d="M15.2 54.4C11.4 55.6 8 52.7 8.4 48.6C8.7 45.8 10.6 43.4 13.3 42.3L34.4 33.4L44.2 38.6C44.8 38.9 44.8 39.8 44.1 40.2L17.4 53.6C16.7 54 16 54.2 15.2 54.4Z"
        fill={`url(#${botId})`}
      />
      <path d="M27.8 35.8L41.8 41.2L35.4 33.1L27.8 35.8Z" fill="#0F172A" opacity="0.28" />
      <path
        d="M10.4 16.6C10.4 11.1 16.2 7.8 20.9 10.5L47.5 25.7C51.9 28.2 54.2 33.1 52.8 37.9C52.6 38.6 51.7 38.8 51.2 38.2C48.8 35.2 44.9 32.8 40.4 31.1L22.4 24.1C20.3 23.3 19.1 21.7 19.7 20C20.2 18.6 21.9 18.1 23.7 18.8L41.2 26.6L21.5 19.9C17.4 18.5 12.2 20.4 10.6 25.4C10.5 24.6 10.4 23.6 10.4 22.4V16.6Z"
        fill={`url(#${topId})`}
      />
      <path
        d="M10.4 16.8C10.4 12.4 14 9.5 18.3 10.2C14.7 11.1 12.5 14.6 13.8 18.8C15.1 23 19 25.4 24 27.3L43 34.4C41.2 36.2 39 37.4 36.2 37.8L18.4 31.3C12.8 29.3 10.4 25.6 10.4 20.8V16.8Z"
        fill={`url(#${midId})`}
      />
      <path
        d="M50 4.5C50.6 9.8 52.2 11.4 57.5 12C52.2 12.6 50.6 14.2 50 19.5C49.4 14.2 47.8 12.6 42.5 12C47.8 11.4 49.4 9.8 50 4.5Z"
        fill={`url(#${starId})`}
      />
    </svg>
  );
}

export function StudioLogo({
  variant = 'horizontal',
  size = 'md',
  showTagline = false,
  subtle = false,
  themeOverride,
  className = '',
}: StudioLogoProps) {
  const markSize =
    size === 'lg' ? 'h-11 w-11 sm:h-15 sm:w-15' : size === 'sm' ? 'h-6 w-6' : 'h-8 w-8';
  const wordSize =
    size === 'lg'
      ? 'text-[27px] sm:text-[40px] font-bold tracking-[-0.03em]'
      : size === 'sm'
        ? 'text-[15px] font-bold tracking-[-0.025em]'
        : 'text-[19px] font-bold tracking-[-0.025em]';

  const studioColor =
    themeOverride === 'light'
      ? '#0E1928'
      : themeOverride === 'dark'
        ? '#FFFFFF'
        : 'var(--sp-brand-ink)';

  const pilotGradient =
    themeOverride === 'light'
      ? 'linear-gradient(100deg, #2563EB 0%, #34659A 55%, #4F46E5 100%)'
      : 'linear-gradient(100deg, #93C5FD 0%, #7FAEFD 55%, #6366F1 100%)';

  if (variant === 'mark') {
    return (
      <span
        className={`inline-flex items-center justify-center ${subtle ? 'opacity-75' : ''} ${className}`}
      >
        <StudioMark className={markSize} />
      </span>
    );
  }

  if (variant === 'stacked') {
    return (
      <div
        className={`inline-flex max-w-full flex-col items-center text-center select-none ${
          subtle ? 'opacity-85' : ''
        } ${className}`}
      >
        <div className="flex items-center gap-2.5 sm:gap-4">
          <StudioMark className={`${markSize} shrink-0`} />
          <span
            aria-hidden="true"
            className={size === 'lg' ? 'h-8 w-px shrink-0 sm:h-11' : 'h-7 w-px shrink-0 sm:h-8'}
            style={{ backgroundColor: 'var(--sp-border-strong)' }}
          />
          <div className="min-w-0 text-left leading-none">
            <span className={`block leading-none ${wordSize}`}>
              <span style={{ color: studioColor }}>Studio</span>
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: pilotGradient }}>
                Pilot
              </span>
            </span>
            {showTagline && (
              <p
                className={`mt-1 font-medium tracking-[0.12em] sm:mt-1.5 sm:tracking-[0.16em] ${
                  size === 'lg' ? 'text-[10px] sm:text-[13px]' : 'text-[10px]'
                }`}
                style={{ color: 'var(--sp-text-secondary)' }}
              >
                Imagine. Create. Refine.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2.5 select-none ${
        subtle ? 'opacity-80' : ''
      } ${className}`}
    >
      <StudioMark className={markSize} />
      {size !== 'sm' && (
        <span
          aria-hidden="true"
          className="h-6 w-px"
          style={{ backgroundColor: 'var(--sp-border-strong)' }}
        />
      )}
      <div className="min-w-0 leading-none">
        <span className={`block leading-none ${wordSize}`}>
          <span style={{ color: studioColor }}>Studio</span>
          <span className="bg-clip-text text-transparent" style={{ backgroundImage: pilotGradient }}>
            Pilot
          </span>
        </span>
        {showTagline && (
          <span
            className="mt-1 block text-[10px] font-medium tracking-[0.15em]"
            style={{ color: 'var(--sp-text-muted)' }}
          >
            Imagine. Create. Refine.
          </span>
        )}
      </div>
    </div>
  );
}
