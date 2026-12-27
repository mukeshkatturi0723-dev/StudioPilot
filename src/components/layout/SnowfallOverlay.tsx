import { useMemo } from 'react';

interface Snowflake {
  id: number;
  left: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

/**
 * Optional, ultra-subtle ambient snow decoration for dark mode.
 * Lightweight GPU-only drift, never obstructs content, honors reduced motion.
 */
export function SnowfallOverlay({ enabled }: { enabled: boolean }) {
  const flakes = useMemo<Snowflake[]>(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        left: `${(i * 43 + 9) % 98}%`,
        size: 1.3 + (i % 2) * 0.8,
        duration: 16 + (i % 6) * 2.8,
        delay: -(i * 1.9),
        opacity: 0.12 + (i % 3) * 0.05,
      })),
    []
  );

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <div
        className="absolute -top-36 left-1/4 h-72 w-96 rounded-full blur-[130px]"
        style={{ backgroundColor: 'rgba(127, 174, 255, 0.055)' }}
      />
      {flakes.map((flake) => (
        <span
          key={flake.id}
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
            backgroundColor: 'rgba(218, 234, 252, 0.85)',
          }}
          className="animate-snowfall-subtle absolute -top-3 rounded-full"
        />
      ))}
    </div>
  );
}
