import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { AUTHORIZED_MODEL_LIST } from '../config/modelRegistry.ts';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.ts';
import {
  acquireDuplicateLock,
  releaseDuplicateLock,
} from '../middleware/rateLimit.ts';
import { formatApiError } from '../services/errorUtils.ts';
import {
  falModelService,
  type StandardModelRequest,
} from '../services/falModelService.ts';
import { getFirebaseAdminStatus } from '../services/firebaseAdmin.ts';
import { getStudioRepository } from '../services/repository.ts';

export const modelsRouter = Router();

function sendSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function initSse(res: Response): void {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
}

modelsRouter.get('/list', (_req, res) => {
  res.json({
    models: AUTHORIZED_MODEL_LIST,
  });
});

modelsRouter.post('/cancel', requireFirebaseAuth, async (req, res) => {
  const body = req.body as { requestId?: string } | undefined;
  if (!body || typeof body.requestId !== 'string' || !body.requestId.trim()) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'requestId is required.',
    });
    return;
  }

  const cancelled = await falModelService.cancelRequest(body.requestId.trim());
  res.json({ cancelled, requestId: body.requestId.trim() });
});

modelsRouter.post('/stream', requireFirebaseAuth, async (req, res) => {
  const uid = req.authUser!.uid;
  const body = req.body as Partial<StandardModelRequest> | undefined;

  if (!body || typeof body.prompt !== 'string' || !body.prompt.trim()) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'A non-empty prompt is required.',
    });
    return;
  }

  const lockHash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        uid,
        conv: body.conversationId ?? '',
        prompt: body.prompt.trim(),
        model: body.model ?? 'auto',
        auto: Boolean(body.autoMode),
        atts: body.attachmentIds ?? [],
        srcs: body.sourceImageUrls ?? [],
        settings: body.settings ?? {},
      })
    )
    .digest('hex');

  if (!acquireDuplicateLock(lockHash)) {
    res.status(409).json({
      error: 'DUPLICATE_REQUEST',
      message: 'An identical request is already running. Please wait for it to finish.',
    });
    return;
  }

  initSse(res);
  const controller = new AbortController();
  const heartbeat = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': ping\n\n');
    }
  }, 15_000);

  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const finalSnapshot = await falModelService.streamImageGeneration(
      body as StandardModelRequest,
      (snapshot) => sendSseEvent(res, 'snapshot', snapshot),
      controller.signal
    );

    // Best-effort persistence of generated image URLs & metadata in Firestore
    if (getFirebaseAdminStatus().firestoreReady && finalSnapshot.artifacts.length > 0) {
      const repo = getStudioRepository();
      const isEdit =
        (Array.isArray(body.sourceImageUrls) && body.sourceImageUrls.length > 0) ||
        (Array.isArray(body.attachmentIds) && body.attachmentIds.length > 0);
      await Promise.allSettled(
        finalSnapshot.artifacts.map((artifact) =>
          repo.saveGeneration(uid, {
            id: artifact.id,
            prompt: artifact.prompt || body.prompt!.trim(),
            title: artifact.title,
            generationType: artifact.type === 'video' ? 'video' : isEdit ? 'edit' : 'image',
            model: artifact.model || finalSnapshot.modelUsed || String(body.model ?? 'auto'),
            resultUrl: artifact.url ?? null,
            conversationId:
              typeof body.conversationId === 'string' ? body.conversationId : null,
            projectId: null,
            width: artifact.width ?? null,
            height: artifact.height ?? null,
            format: artifact.format ?? null,
            status: artifact.status === 'failed' ? 'failed' : 'completed',
            createdAt: artifact.createdAt || new Date().toISOString(),
          })
        )
      );
    }

    sendSseEvent(res, 'done', finalSnapshot);
    res.end();
  } catch (error) {
    if (!controller.signal.aborted) {
      const formatted = formatApiError(
        error,
        'Unexpected error while invoking fal.ai Standard Model API.'
      );
      sendSseEvent(res, 'error', {
        error: formatted.code,
        message: formatted.message,
      });
    }
    if (!res.writableEnded) {
      res.end();
    }
  } finally {
    clearInterval(heartbeat);
    releaseDuplicateLock(lockHash);
  }
});
