import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  FolderPlus,
  ImagePlus,
  Info,
  Loader2,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getFriendlyModelName, MODEL_OPTIONS } from '../../data/suggestions';
import { apiClient } from '../../services/apiClient';
import { useStudio } from '../../state/StudioContext';
import type { MediaResult } from '../../types/studio';
import { BeforeAfterSlider } from './BeforeAfterSlider';

interface MediaResultCardProps {
  result: MediaResult;
  compact?: boolean;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function MediaResultCard({ result, compact = false }: MediaResultCardProps) {
  const {
    startEditingImage,
    useAsReferenceImage,
    sendMessage,
    regenerateWithModel,
    isSending,
    projects,
    addCreationToProject,
    createProject,
    showToast,
  } = useStudio();

  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [compareMode, setCompareMode] = useState(true);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [modelPickerOpen, setModelPickerOpen] = useState(false);

  const t2iModels = MODEL_OPTIONS.filter((m) => m.category === 'text-to-image');

  // Full-screen zoom & drag-to-pan state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const friendlyModel = getFriendlyModelName(result.model);

  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const openFullscreen = () => {
    resetZoom();
    setFullscreenOpen(true);
  };

  const openDetails = () => {
    resetZoom();
    setDetailsOpen(true);
  };

  useEffect(() => {
    if (!detailsOpen && !fullscreenOpen) {
      resetZoom();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailsOpen(false);
        setFullscreenOpen(false);
      }
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(MAX_ZOOM, +(z + 0.5).toFixed(2)));
      if (e.key === '-') {
        setZoom((z) => {
          const next = Math.max(MIN_ZOOM, +(z - 0.5).toFixed(2));
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
      }
      if (e.key === '0') resetZoom();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailsOpen, fullscreenOpen]);

  const handleZoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, +(z + 0.5).toFixed(2)));
  const handleZoomOut = () =>
    setZoom((z) => {
      const next = Math.max(MIN_ZOOM, +(z - 0.5).toFixed(2));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });

  const handleWheelZoom = (e: ReactWheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom((prev) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +(prev + delta).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    setPan({
      x: dragOriginRef.current.panX + dx,
      y: dragOriginRef.current.panY + dy,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragOriginRef.current = null;
  };

  const handleDownload = async () => {
    if (!result.url || downloading) return;
    setDownloading(true);
    const ext = result.format ?? 'png';
    const base =
      result.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'studiopilot-creation';
    const res = await apiClient.downloadMedia(result.url, `${base}.${ext}`);
    setDownloading(false);
    if (!res.ok) {
      showToast(res.message, 'error');
    }
  };

  const handleCopyPrompt = async () => {
    if (!result.prompt) return;
    try {
      await navigator.clipboard.writeText(result.prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Could not copy prompt.', 'error');
    }
  };

  const handleRegenerate = () => {
    if (!result.prompt || isSending) return;
    setDetailsOpen(false);
    void sendMessage(result.prompt);
  };

  const handleVariations = () => {
    if (!result.url || isSending) return;
    setDetailsOpen(false);
    useAsReferenceImage(result);
    showToast('Describe a style or variation and press Generate.', 'info');
  };

  const handleQuickCreateProject = () => {
    const trimmed = newProjectName.trim();
    if (!trimmed) return;
    const proj = createProject(trimmed);
    addCreationToProject(proj.id, result.id);
    setNewProjectName('');
  };

  const ratioLabel =
    result.width && result.height
      ? `${result.width} × ${result.height}`
      : result.format?.toUpperCase();

  return (
    <>
      <figure className={`group relative ${compact ? 'w-full' : 'inline-block max-w-full'}`}>
        <div
          className={`relative overflow-hidden rounded-2xl border ${
            compact ? 'w-full' : 'inline-block max-w-[min(100%,360px)] sm:max-w-[400px]'
          }`}
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-border)',
            boxShadow: 'var(--sp-shadow-sm)',
          }}
        >
          {result.url && result.type === 'image' && result.beforeUrl && compareMode ? (
            <BeforeAfterSlider
              beforeUrl={result.beforeUrl}
              afterUrl={result.url}
              alt={result.title}
              onOpenFullScreen={openFullscreen}
            />
          ) : (
            result.url &&
            result.type === 'image' && (
              <img
                src={result.url}
                alt={result.title}
                onClick={openFullscreen}
                className={`block cursor-zoom-in transition-transform duration-300 ${
                  compact
                    ? 'h-auto w-full object-cover'
                    : 'max-h-[300px] w-auto max-w-full object-contain sm:max-h-[340px]'
                }`}
              />
            )
          )}

          {result.url && result.type === 'video' && (
            <video
              src={result.url}
              controls
              playsInline
              className="block max-h-[340px] w-auto max-w-full object-contain"
            />
          )}

          {/* Clean 4-icon action bar: Expand, Edit, Download, Info (!) */}
          {result.url && result.status === 'completed' && result.type === 'image' && (
            <div
              className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full px-2 py-1 opacity-100 backdrop-blur-md transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
              style={{
                backgroundColor: 'rgba(10, 12, 16, 0.82)',
                color: '#f4f3f1',
              }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFullscreen();
                }}
                title="Expand full screen"
                aria-label="Expand full screen"
                className="inline-flex items-center justify-center rounded-full p-1.5 hover:bg-white/15"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  startEditingImage(result);
                }}
                title="Edit image"
                aria-label="Edit image"
                className="inline-flex items-center justify-center rounded-full p-1.5 hover:bg-white/15"
              >
                <Wand2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDownload();
                }}
                disabled={downloading}
                title="Download image"
                aria-label="Download image"
                className="inline-flex items-center justify-center rounded-full p-1.5 hover:bg-white/15 disabled:opacity-50"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openDetails();
                }}
                title="Inspect details"
                aria-label="Inspect details"
                className="inline-flex items-center justify-center rounded-full p-1.5 hover:bg-white/15"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <figcaption
          className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs"
          style={{ color: 'var(--sp-text-muted)' }}
        >
          <span className="truncate">
            {friendlyModel}
            {ratioLabel ? ` · ${ratioLabel}` : ''}
          </span>
          <div className="relative flex items-center gap-2.5">
            {result.beforeUrl && !compact && (
              <button
                type="button"
                onClick={() => setCompareMode((v) => !v)}
                className="font-medium transition-opacity hover:opacity-80"
                style={{ color: 'var(--sp-accent)' }}
              >
                {compareMode ? 'After only' : 'Compare'}
              </button>
            )}
            {!compact && result.prompt && !result.beforeUrl && (
              <div className="relative">
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() => setModelPickerOpen((v) => !v)}
                  className="transition-opacity hover:opacity-80 disabled:opacity-40"
                  style={{ color: 'var(--sp-text-secondary)' }}
                >
                  Try model ▾
                </button>
                {modelPickerOpen && (
                  <div
                    className="animate-fade-in absolute bottom-6 right-0 z-40 w-44 overflow-hidden rounded-xl border py-1"
                    style={{
                      backgroundColor: 'var(--sp-elevated-solid)',
                      borderColor: 'var(--sp-border-strong)',
                      boxShadow: 'var(--sp-shadow-lg)',
                    }}
                  >
                    {t2iModels.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setModelPickerOpen(false);
                          void regenerateWithModel(result.prompt, m.id);
                        }}
                        className="sp-hover flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px]"
                        style={{ color: 'var(--sp-text)' }}
                      >
                        <span>{m.name}</span>
                        {result.model === m.id && (
                          <Check className="h-3 w-3" style={{ color: 'var(--sp-accent)' }} />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={openDetails}
              className="shrink-0 transition-opacity hover:opacity-80"
              style={{ color: 'var(--sp-text-secondary)' }}
            >
              Inspect
            </button>
          </div>
        </figcaption>
      </figure>

      {/* Clean Full-Screen Image Preview (Download + Zoom + Close only) */}
      {fullscreenOpen &&
        result.url &&
        result.type === 'image' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Full screen preview: ${result.title}`}
            onClick={() => setFullscreenOpen(false)}
            className="animate-fade-in fixed inset-0 z-[70] flex items-center justify-center bg-black/92 p-3 backdrop-blur-md sm:p-6"
          >
          {/* Top-right floating Download & Close controls */}
          <div
            className="absolute right-4 top-4 z-20 flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={downloading}
              aria-label="Download image"
              title="Download"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/15 disabled:opacity-50"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{downloading ? 'Saving...' : 'Download'}</span>
            </button>

            <button
              type="button"
              onClick={() => setFullscreenOpen(false)}
              aria-label="Close full screen preview"
              title="Close"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            onWheel={handleWheelZoom}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={() => (zoom > 1 ? resetZoom() : setZoom(2))}
            className={`relative flex h-full w-full items-center justify-center overflow-hidden select-none ${
              zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
            }`}
            style={{ touchAction: 'none' }}
          >
            <img
              src={result.url}
              alt={result.title}
              draggable={false}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
            />

            {zoom > 1 && (
              <div
                className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-3 py-1 text-white backdrop-blur-md"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={handleZoomOut}
                  aria-label="Zoom out"
                  className="rounded-full p-1 hover:bg-white/15"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[44px] text-center text-[11px] font-mono">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  aria-label="Zoom in"
                  className="rounded-full p-1 hover:bg-white/15"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={resetZoom}
                  aria-label="Reset zoom"
                  className="ml-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] hover:bg-white/15"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
            )}
          </div>
        </div>,
          document.body
        )}

      {/* Inspect Details & Actions Modal (triggered by Inspect or ! Info icon) */}
      {detailsOpen &&
        result.url &&
        result.type === 'image' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={result.title}
            onClick={() => setDetailsOpen(false)}
            className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-md sm:p-6"
            style={{ backgroundColor: 'var(--sp-overlay)' }}
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sp-glass relative flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border lg:flex-row"
            style={{
              borderColor: 'var(--sp-border-strong)',
              boxShadow: 'var(--sp-shadow-lg)',
            }}
          >
            <button
              type="button"
              onClick={() => setDetailsOpen(false)}
              aria-label="Close viewer"
              className="sp-hover absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md"
              style={{
                backgroundColor: 'var(--sp-surface)',
                color: 'var(--sp-text)',
              }}
            >
              <X className="h-4 w-4" />
            </button>

            {/* Interactive Zoom & Drag-to-Pan Stage */}
            <div
              onWheel={handleWheelZoom}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onDoubleClick={() => (zoom > 1 ? resetZoom() : setZoom(2))}
              className={`relative flex flex-1 items-center justify-center overflow-hidden p-4 select-none ${
                zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
              }`}
              style={{ backgroundColor: 'var(--sp-bg)', touchAction: 'none' }}
            >
              <img
                src={result.url}
                alt={result.title}
                draggable={false}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="max-h-full max-w-full rounded-lg object-contain"
              />

              {/* Zoom Toolbar */}
              <div
                className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border px-2 py-1 backdrop-blur-md"
                style={{
                  backgroundColor: 'rgba(10, 12, 16, 0.78)',
                  borderColor: 'rgba(255,255,255,0.14)',
                  color: '#f8fafc',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= MIN_ZOOM}
                  aria-label="Zoom out"
                  className="rounded-full p-1.5 hover:bg-white/15 disabled:opacity-35"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[44px] text-center text-[11px] font-mono">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= MAX_ZOOM}
                  aria-label="Zoom in"
                  className="rounded-full p-1.5 hover:bg-white/15 disabled:opacity-35"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={resetZoom}
                    aria-label="Reset zoom"
                    title="Reset zoom"
                    className="ml-0.5 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] hover:bg-white/15"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            {/* Metadata & Actions Panel */}
            <div
              className="flex w-full shrink-0 flex-col justify-between gap-5 overflow-y-auto border-t p-5 lg:w-80 lg:border-l lg:border-t-0"
              style={{ borderColor: 'var(--sp-border)' }}
            >
              <div className="space-y-4">
                <div className="pr-8">
                  <h3 className="font-serif-display text-2xl" style={{ color: 'var(--sp-text)' }}>
                    {result.title}
                  </h3>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                    {new Date(result.createdAt).toLocaleString([], {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>

                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt style={{ color: 'var(--sp-text-muted)' }}>Model</dt>
                    <dd className="font-medium" style={{ color: 'var(--sp-text)' }}>
                      {friendlyModel}
                    </dd>
                  </div>
                  {result.width && result.height && (
                    <div className="flex justify-between gap-3">
                      <dt style={{ color: 'var(--sp-text-muted)' }}>Dimensions</dt>
                      <dd className="font-medium" style={{ color: 'var(--sp-text)' }}>
                        {result.width} × {result.height}
                      </dd>
                    </div>
                  )}
                  {result.format && (
                    <div className="flex justify-between gap-3">
                      <dt style={{ color: 'var(--sp-text-muted)' }}>Format</dt>
                      <dd className="font-medium uppercase" style={{ color: 'var(--sp-text)' }}>
                        {result.format}
                      </dd>
                    </div>
                  )}
                </dl>

                {result.prompt && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px] font-medium tracking-wider uppercase"
                        style={{ color: 'var(--sp-text-muted)' }}
                      >
                        Prompt
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyPrompt()}
                        className="inline-flex items-center gap-1 text-[11px]"
                        style={{ color: 'var(--sp-accent)' }}
                      >
                        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p
                      className="rounded-lg p-3 text-xs leading-relaxed"
                      style={{
                        backgroundColor: 'var(--sp-surface)',
                        color: 'var(--sp-text-secondary)',
                      }}
                    >
                      {result.prompt}
                    </p>
                  </div>
                )}

                {/* Add to Project */}
                <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--sp-border)' }}>
                  <span
                    className="flex items-center gap-1.5 text-[11px] font-medium tracking-wider uppercase"
                    style={{ color: 'var(--sp-text-muted)' }}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    Projects
                  </span>
                  {projects.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {projects.map((proj) => {
                        const included = proj.itemIds.includes(result.id);
                        return (
                          <button
                            key={proj.id}
                            type="button"
                            onClick={() => {
                              if (!included) addCreationToProject(proj.id, result.id);
                            }}
                            className="rounded-full border px-2.5 py-1 text-[11px] transition-colors"
                            style={{
                              backgroundColor: included ? 'var(--sp-accent-soft)' : 'transparent',
                              borderColor: included ? 'var(--sp-accent-border)' : 'var(--sp-border)',
                              color: included ? 'var(--sp-accent)' : 'var(--sp-text-secondary)',
                            }}
                          >
                            {included ? `✓ ${proj.name}` : `+ ${proj.name}`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleQuickCreateProject();
                      }}
                      placeholder="New project name..."
                      className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none"
                      style={{
                        backgroundColor: 'var(--sp-surface)',
                        borderColor: 'var(--sp-border)',
                        color: 'var(--sp-text)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleQuickCreateProject}
                      className="sp-hover rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                      style={{
                        borderColor: 'var(--sp-border)',
                        color: 'var(--sp-text)',
                      }}
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDetailsOpen(false);
                      openFullscreen();
                    }}
                    className="sp-hover flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
                    style={{
                      borderColor: 'var(--sp-border-strong)',
                      color: 'var(--sp-text)',
                    }}
                  >
                    <Maximize2 className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
                    Expand
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailsOpen(false);
                      startEditingImage(result);
                    }}
                    className="sp-hover flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium"
                    style={{
                      borderColor: 'var(--sp-border-strong)',
                      color: 'var(--sp-text)',
                    }}
                  >
                    <Wand2 className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
                    Edit
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleVariations}
                    className="sp-hover flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium"
                    style={{
                      borderColor: 'var(--sp-border-strong)',
                      color: 'var(--sp-text)',
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--sp-accent)' }} />
                    Vary
                  </button>
                  <button
                    type="button"
                    onClick={handleRegenerate}
                    disabled={isSending || !result.prompt}
                    className="sp-hover flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium disabled:opacity-40"
                    style={{
                      borderColor: 'var(--sp-border-strong)',
                      color: 'var(--sp-text)',
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailsOpen(false);
                      useAsReferenceImage(result);
                    }}
                    className="sp-hover flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium"
                    style={{
                      borderColor: 'var(--sp-border-strong)',
                      color: 'var(--sp-text)',
                    }}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Ref
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={downloading}
                  className="sp-accent-btn flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium disabled:opacity-50"
                >
                  {downloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {downloading ? 'Saving...' : 'Download Image'}
                </button>
              </div>
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
