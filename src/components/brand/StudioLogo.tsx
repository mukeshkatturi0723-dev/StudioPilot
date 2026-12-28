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
 * StudioPilot Brand Mark matching the exact reference emblem:
 * - Tilted rounded photo frame with mountain peaks & warm sun
 * - Flowing 3D S-ribbon (violet → electric blue on top, violet → coral-pink → warm gold on bottom)
 * - Luminous orbital swoosh wrapping the frame
 * - Diagonal glowing magic wand with golden 4-point star & accent sparkles
 */
export function StudioMark({ className = 'h-7 w-7' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const frameId = `sp-frame-${uid}`;
  const mtnId = `sp-mtn-${uid}`;
  const topRibId = `sp-top-${uid}`;
  const midRibId = `sp-mid-${uid}`;
  const botRibId = `sp-bot-${uid}`;
  const wandId = `sp-wand-${uid}`;
  const starId = `sp-star-${uid}`;
  const orbitId = `sp-orbit-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={frameId} x1="12" y1="14" x2="46" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="50%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={mtnId} x1="16" y1="34" x2="42" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={topRibId} x1="14" y1="18" x2="44" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="45%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={midRibId} x1="16" y1="22" x2="44" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="50%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#FB923C" />
        </linearGradient>
        <linearGradient id={botRibId} x1="16" y1="48" x2="44" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="45%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#FDBA74" />
        </linearGradient>
        <linearGradient id={wandId} x1="31" y1="30" x2="47" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="60%" stopColor="#E0E7FF" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <linearGradient id={starId} x1="42" y1="4" x2="58" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
        <linearGradient id={orbitId} x1="5" y1="29" x2="44" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F0ABFC" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#E879F9" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FDBA74" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Tilted rounded photo frame with mountain & sun */}
      <g transform="rotate(-10 30 35)">
        <rect
          x="13.5"
          y="16.5"
          width="32"
          height="36"
          rx="6.5"
          fill="#0B1120"
          fillOpacity="0.65"
          stroke={`url(#${frameId})`}
          strokeWidth="2.1"
        />
        <path
          d="M16.5 47L24.5 36.5L29.5 42L34.5 37L42 47H16.5Z"
          fill={`url(#${mtnId})`}
        />
        <circle cx="35.5" cy="31.5" r="2.5" fill="#FDBA74" />
      </g>

      {/* Back orbital arc */}
      <path
        d="M8.5 28.5C4.5 35.5 13 44.5 34.5 47.5"
        stroke={`url(#${orbitId})`}
        strokeWidth="1.9"
        strokeLinecap="round"
      />

      {/* S-ribbon: lower coral-pink-gold curve */}
      <path
        d="M15.5 46.5C21.5 52.5 33 53 39.5 47.2C44.5 42.8 44 35.5 36.5 31.8L25 26.2"
        stroke={`url(#${botRibId})`}
        strokeWidth="7.6"
        strokeLinecap="round"
      />

      {/* S-ribbon: diagonal 3D fold shading */}
      <path
        d="M21 30.8L36.5 37.8"
        stroke="#311042"
        strokeOpacity="0.32"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* S-ribbon: upper violet-to-electric-blue curve */}
      <path
        d="M41 18.8C35 13.8 24 14 18.5 19.2C13.5 23.8 14.5 30.2 22 33.6L33.5 38.8"
        stroke={`url(#${topRibId})`}
        strokeWidth="7.6"
        strokeLinecap="round"
      />

      {/* S-ribbon inner highlight */}
      <path
        d="M24 16.5C29.5 15.2 35.5 16.2 39.5 19.2"
        stroke="#BAE6FD"
        strokeOpacity="0.55"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Magic wand */}
      <path
        d="M32 29L46.5 14.5"
        stroke={`url(#${wandId})`}
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Main 4-point golden star */}
      <path
        d="M50.5 4C51.2 9.2 52.8 10.8 58 11.5C52.8 12.2 51.2 13.8 50.5 19C49.8 13.8 48.2 12.2 43 11.5C48.2 10.8 49.8 9.2 50.5 4Z"
        fill={`url(#${starId})`}
      />

      {/* Two smaller accent stars */}
      <path
        d="M56.5 18.5C56.8 20.6 57.5 21.3 59.6 21.6C57.5 21.9 56.8 22.6 56.5 24.7C56.2 22.6 55.5 21.9 53.4 21.6C55.5 21.3 56.2 20.6 56.5 18.5Z"
        fill="#FDBA74"
      />
      <path
        d="M59.2 7.2C59.4 8.5 59.8 8.9 61.1 9.1C59.8 9.3 59.4 9.7 59.2 11C59 9.7 58.6 9.3 57.3 9.1C58.6 8.9 59 8.5 59.2 7.2Z"
        fill="#A855F7"
      />
    </svg>
  );
}

/**
 * Renders "Pilot" with the signature 4-point sparkle star replacing the dot on "i".
 */
function PilotWordmark({
  gradient,
  starSizeClass,
}: {
  gradient: string;
  starSizeClass: string;
}) {
  return (
    <span className="inline-flex items-baseline">
      <span className="bg-clip-text text-transparent" style={{ backgroundImage: gradient }}>
        P
      </span>
      <span className="relative inline-block">
        <span className="bg-clip-text text-transparent" style={{ backgroundImage: gradient }}>
          ı
        </span>
        <svg
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 ${starSizeClass}`}
        >
          <path
            d="M8 0.5C8.5 5.2 10.8 7.5 15.5 8C10.8 8.5 8.5 10.8 8 15.5C7.5 10.8 5.2 8.5 0.5 8C5.2 7.5 7.5 5.2 8 0.5Z"
            fill="#C084FC"
          />
        </svg>
      </span>
      <span className="bg-clip-text text-transparent" style={{ backgroundImage: gradient }}>
        lot
      </span>
    </span>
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
    size === 'lg' ? 'h-14 w-14 sm:h-16 sm:w-16' : size === 'sm' ? 'h-6 w-6' : 'h-9 w-9';
  const wordSize =
    size === 'lg'
      ? 'text-[34px] sm:text-[42px] font-bold tracking-[-0.03em]'
      : size === 'sm'
        ? 'text-[16px] font-bold tracking-[-0.025em]'
        : 'text-[20px] font-bold tracking-[-0.025em]';

  const starDotSize =
    size === 'lg'
      ? '-top-[0.14em] h-[0.34em] w-[0.34em]'
      : size === 'sm'
        ? '-top-[0.14em] h-[0.36em] w-[0.36em]'
        : '-top-[0.14em] h-[0.35em] w-[0.35em]';

  const studioColor =
    themeOverride === 'light'
      ? '#0E1928'
      : themeOverride === 'dark'
        ? '#FFFFFF'
        : 'var(--sp-brand-ink)';

  const pilotGradient =
    themeOverride === 'light'
      ? 'linear-gradient(95deg, #9333EA 0%, #6366F1 55%, #0284C7 100%)'
      : 'linear-gradient(95deg, #D946EF 0%, #A855F7 42%, #60A5FA 78%, #38BDF8 100%)';

  const renderWordmark = () => (
    <span className={`relative inline-block leading-none ${wordSize}`}>
      <span style={{ color: studioColor }}>Studio</span>
      <PilotWordmark gradient={pilotGradient} starSizeClass={starDotSize} />
    </span>
  );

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
        className={`inline-flex flex-col items-center text-center select-none ${
          subtle ? 'opacity-85' : ''
        } ${className}`}
      >
        <div className="flex items-center gap-3.5 sm:gap-4">
          <StudioMark className={markSize} />
          <div className="text-left leading-none">
            {renderWordmark()}
            {showTagline && (
              <div className="mt-1.5">
                <p
                  className={`font-medium tracking-[0.16em] ${
                    size === 'lg' ? 'text-xs sm:text-[13px]' : 'text-[10px]'
                  }`}
                  style={{ color: 'var(--sp-text-secondary)' }}
                >
                  Imagine ✦ Create ✦ Refine
                </p>
                <div
                  aria-hidden="true"
                  className="mt-1.5 h-[1.5px] w-3/4 rounded-full opacity-75"
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(168,85,247,0) 0%, #A855F7 35%, #FDBA74 75%, rgba(253,186,116,0) 100%)',
                  }}
                />
              </div>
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
      <div className="min-w-0 leading-none">
        {renderWordmark()}
        {showTagline && (
          <span
            className="mt-1 block text-[10px] font-medium tracking-[0.15em]"
            style={{ color: 'var(--sp-text-muted)' }}
          >
            Imagine ✦ Create ✦ Refine
          </span>
        )}
      </div>
    </div>
  );
}
