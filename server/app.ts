import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getServerConfig } from './config/env.ts';
import { createRateLimiter } from './middleware/rateLimit.ts';
import { agentRouter } from './routes/agent.ts';
import { assistantRouter } from './routes/assistant.ts';
import { authRouter } from './routes/auth.ts';
import { healthRouter } from './routes/health.ts';
import { mediaRouter } from './routes/media.ts';
import { modelsRouter } from './routes/models.ts';
import { uploadsRouter } from './routes/uploads.ts';
import { workspaceRouter } from './routes/workspace.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

export function createStudioApp() {
  const config = getServerConfig();
  const app = express();
  const apiRateLimiter = createRateLimiter();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });

  app.use(
    cors({
      origin: config.corsOrigins.length === 1 ? config.corsOrigins[0] : config.corsOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '4mb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/workspace', workspaceRouter);
  app.use('/api/media', mediaRouter);
  app.use('/api/models', apiRateLimiter, modelsRouter);
  app.use('/api/agent', apiRateLimiter, agentRouter);
  app.use('/api/assistant', apiRateLimiter, assistantRouter);
  app.use('/api/uploads', apiRateLimiter, uploadsRouter);

  if (
    process.env.NODE_ENV === 'production' &&
    !process.env.VERCEL &&
    fs.existsSync(distDir)
  ) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: 'API endpoint not found.',
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.parse.failed'
    ) {
      if (res.headersSent) return;
      res.status(400).json({
        error: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
      });
      return;
    }
    console.error('[StudioPilot Backend] Unhandled error:', err);
    if (res.headersSent) return;
    res.status(500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
    });
  });

  return app;
}
