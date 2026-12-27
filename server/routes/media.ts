import { Router } from 'express';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.ts';
import { isAllowedFalMediaUrl } from '../services/storageService.ts';

export const mediaRouter = Router();

const SAFE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif']);

mediaRouter.get('/download', requireFirebaseAuth, async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  const rawFilename =
    typeof req.query.filename === 'string' ? req.query.filename.trim() : 'studiopilot-image.png';

  if (!rawUrl || !isAllowedFalMediaUrl(rawUrl)) {
    res.status(400).json({
      error: 'INVALID_MEDIA_URL',
      message: 'Only valid HTTPS fal.media URLs can be downloaded.',
    });
    return;
  }

  const sanitizedBase = rawFilename
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  const extMatch = sanitizedBase.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch && SAFE_EXTENSIONS.has(extMatch[1].toLowerCase())
    ? extMatch[1].toLowerCase()
    : 'png';
  const baseWithoutExt = sanitizedBase.replace(/\.[a-zA-Z0-9]+$/, '') || 'studiopilot-image';
  const safeFilename = `${baseWithoutExt}.${ext}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const upstream = await fetch(rawUrl, { signal: controller.signal });
    if (!upstream.ok) {
      res.status(502).json({
        error: 'UPSTREAM_DOWNLOAD_FAILED',
        message: `Failed to fetch media (HTTP ${upstream.status}).`,
      });
      return;
    }

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    if (!contentType.startsWith('image/')) {
      res.status(415).json({
        error: 'INVALID_MEDIA_TYPE',
        message: 'Requested URL did not return an image.',
      });
      return;
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
    res.setHeader('Content-Length', String(buffer.byteLength));
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  } catch (error) {
    res.status(502).json({
      error: 'DOWNLOAD_ERROR',
      message:
        error instanceof Error && error.name === 'AbortError'
          ? 'Media download timed out.'
          : 'Could not download media file from CDN.',
    });
  } finally {
    clearTimeout(timeout);
  }
});
