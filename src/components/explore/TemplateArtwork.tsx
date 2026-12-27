import { useState } from 'react';
import type { CreativeTemplate } from '../../data/templates';

/**
 * Renders clean, full-bleed template artwork without obscuring the image with
 * baked-on HTML text overlays. Includes a graceful gradient fallback if loading fails.
 */
export function TemplateArtwork({ template }: { template: CreativeTemplate }) {
  const [failed, setFailed] = useState(false);
  const [c1, c2, c3] = template.palette;

  return (
    <div
      className="relative aspect-[4/5] w-full overflow-hidden"
      style={{
        background: `linear-gradient(145deg, ${c1} 0%, ${c3} 65%, ${c2}33 100%)`,
      }}
    >
      {!failed && (
        <img
          src={template.imageUrl}
          alt={template.title}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

export async function rasterizeTemplateToPngFile(template: CreativeTemplate): Promise<File> {
  const safeName = template.id.replace(/[^a-z0-9-_]/gi, '-');
  const res = await fetch(template.imageUrl);
  if (!res.ok) throw new Error('Failed to load template reference image.');
  const blob = await res.blob();
  const ext = blob.type.includes('png') ? 'png' : 'jpg';
  return new File([blob], `template-${safeName}.${ext}`, {
    type: blob.type || 'image/jpeg',
  });
}
