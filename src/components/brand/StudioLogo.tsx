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
 * StudioPilot Brand Mark:
 * Rounded creative frame with stylized mountain & sun motif, crossed by a
 * flowing 3D S-ribbon (violet → coral-gold → electric blue), magic wand &
 * golden 4-point sparkle, and luminous orbital arc.
 */
export function StudioMark({ className = 'h-7 w-7' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const frameId = `sp-frame-${uid}`;
  const ribbonTopId = `sp-rtop-${uid}`;
  const ribbonBotId = `sp-rbot-${uid}`;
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
        <linearGradient id={frameId} x1="10" y1="12" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={ribbonTopId} x1="12" y1="14" x2="48" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="50%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={ribbonBotId} x1="14" y1="30" x2="46" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="45%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#FDBA74" />
        </linearGradient>
        <linearGradient id={starId} x1="42" y1="4" x2="58" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={orbitId} x1="6" y1="26" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E879F9" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#A855F7" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Tilted rounded frame with mountain + sun */}
      <g transform="rotate(-7 30 34)">
        <rect
          x="13"
          y="16"
          width="33"
          height="36"
          rx="7"
          fill="#0F172A"
          fillOpacity="0.45"
          stroke={`url(#${frameId})`}
          strokeWidth="2.2"
        />
        <path
          d="M16.5 46L25 35.5L30.5 41.5L35.5 36L42.5 46H16.5Z"
          fill="#6366F1"
          fillOpacity="0.45"
        />
        <circle cx="35.5" cy="31" r="2.6" fill="#FDBA74" />
      </g>

      {/* Luminous orbital arc */}
      <path
        d="M8.5 29.5C5.5 38 15 47 33 47.5"
        stroke={`url(#${orbitId})`}
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Flowing S-ribbon: lower coral-gold sweep */}
      <path
        d="M17.5 47.5C22.5 51.5 31.5 52 37.5 47.5C43 43.3 43.5 36.2 37 32.5L26.5 27.2C23.2 25.5 22.8 22.5 25 20.5"
        stroke={`url(#${ribbonBotId})`}
        strokeWidth="7.8"
        strokeLinecap="round"
      />

      {/* Flowing S-ribbon: upper violet-to-cyan sweep */}
      <path
        d="M39 18.5C34 14.5 25 14.5 19.5 19C14.2 23.3 14.5 30 21 33.4L31.5 38.6"
        stroke={`url(#${ribbonTopId})`}
        strokeWidth="7.8"
        strokeLinecap="round"
      />

      {/* Magic wand */}
      <path
        d="M32 28.5L45.5 15.5"
        stroke="#F8FAFC"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Primary 4-point golden star */}
      <path
        d="M50.5 4.5C51.2 9.4 52.8 11 57.5 11.7C52.8 12.4 51.2 14 50.5 18.9C49.8 14 48.2 12.4 43.5 11.7C48.2 11 49.8 9.4 50.5 4.5Z"
        fill={`url(#${starId})`}
      />
      {/* Accent mini sparkles */}
      <path
        d="M57 18.5C57.3 20.4 58 21.1 59.8 21.4C58 21.7 57.3 22.4 57 24.3C56.7 22.4 56 21.7 54.2 21.4C56 21.1 56.7 20.4 57 18.5Z"
        fill="#FDBA74"
      />
      <path
        d="M59.2 7.5C59.4 8.7 59.8 9.1 61 9.3C59.8 9.5 59.4 9.9 59.2 11.1C59 9.9 58.6 9.5 57.4 9.3C58.6 9.1 59 8.7 59.2 7.5Z"
        fill="#A855F7"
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
    size === 'lg' ? 'h-14 w-14 sm:h-16 sm:w-16' : size === 'sm' ? 'h-6 w-6' : 'h-9 w-9';
  const wordSize =
    size === 'lg'
      ? 'text-[34px] sm:text-[42px] font-bold tracking-[-0.03em]'
      : size === 'sm'
        ? 'text-[16px] font-bold tracking-[-0.025em]'
        : 'text-[20px] font-bold tracking-[-0.025em]';

  const studioColor =
    themeOverride === 'light'
      ? '#0E1928'
      : themeOverride === 'dark'
        ? '#FFFFFF'
        : 'var(--sp-brand-ink)';

  const pilotGradient =
    themeOverride === 'light'
      ? 'linear-gradient(95deg, #7C3AED 0%, #6366F1 55%, #0284C7 100%)'
      : 'linear-gradient(95deg, #C084FC 0%, #818CF8 55%, #38BDF8 100%)';

  const renderWordmark = () => (
    <span className={`relative inline-block leading-none ${wordSize}`}>
      <span style={{ color: studioColor }}>Studio</span>
      <span className="bg-clip-text text-transparent" style={{ backgroundImage: pilotGradient }}>
        Pilot
      </span>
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
              <p
                className={`mt-1.5 font-medium tracking-[0.16em] ${
                  size === 'lg' ? 'text-xs sm:text-[13px]' : 'text-[10px]'
                }`}
                style={{ color: 'var(--sp-text-secondary)' }}
              >
                Imagine ✦ Create ✦ Refine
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
