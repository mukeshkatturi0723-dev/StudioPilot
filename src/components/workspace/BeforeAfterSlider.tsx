import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  alt: string;
  onOpenFullScreen?: () => void;
}

/**
 * Interactive draggable Before / After comparison slider for image edits.
 * Lets users compare the original image against the edited output directly inline.
 */
export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  alt,
  onOpenFullScreen,
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(4, Math.min(96, Math.round(pct))));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={onOpenFullScreen}
      role="slider"
      aria-label="Compare before and after image"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={position}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') setPosition((p) => Math.max(4, p - 5));
        if (e.key === 'ArrowRight') setPosition((p) => Math.min(96, p + 5));
      }}
      className="relative cursor-ew-resize overflow-hidden select-none"
      style={{ touchAction: 'none' }}
    >
      {/* After (full base image) */}
      <img
        src={afterUrl}
        alt={alt}
        draggable={false}
        className="block max-h-[300px] w-auto max-w-full object-contain sm:max-h-[340px]"
      />

      {/* Before (clipped to slider position) */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src={beforeUrl}
          alt={`Before: ${alt}`}
          draggable={false}
          className="block h-full w-full object-cover"
        />
      </div>

      {/* Labels */}
      <span
        className="pointer-events-none absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm"
        style={{ backgroundColor: 'rgba(8, 13, 20, 0.72)', color: '#f3f6fb' }}
      >
        Before
      </span>
      <span
        className="pointer-events-none absolute right-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm"
        style={{ backgroundColor: 'rgba(8, 13, 20, 0.72)', color: '#93c5fd' }}
      >
        After
      </span>

      {/* Divider line & handle */}
      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow"
        style={{ left: `${position}%` }}
      >
        <div
          className="absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border shadow-md"
          style={{
            backgroundColor: 'var(--sp-elevated-solid)',
            borderColor: 'var(--sp-border-strong)',
            color: 'var(--sp-text)',
          }}
        >
          <MoveHorizontal className="h-3.5 w-3.5" />
        </div>
      </div>
    </div>
  );
}
