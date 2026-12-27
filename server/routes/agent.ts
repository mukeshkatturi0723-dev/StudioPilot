import type { AgentAnswer } from '@fal-ai/client';
import { Router, type Response } from 'express';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.ts';
import { formatApiError } from '../services/errorUtils.ts';
import {
  falAgentService,
  type AgentRunRequest,
} from '../services/falAgentService.ts';
import { getFirebaseAdminStatus } from '../services/firebaseAdmin.ts';
import { getStudioRepository } from '../services/repository.ts';

export const agentRouter = Router();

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

function formatErrorPayload(error: unknown): {
  statusCode: number;
  code: string;
  message: string;
} {
  return formatApiError(error, 'Unexpected error while invoking fal Agent SDK.');
}

agentRouter.get('/status', (_req, res) => {
  res.json(falAgentService.getStatus());
});

agentRouter.post('/chat', requireFirebaseAuth, async (req, res) => {
  const body = req.body as Partial<AgentRunRequest> | undefined;

  if (!body || typeof body.prompt !== 'string' || !body.prompt.trim()) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'A non-empty prompt is required.',
    });
    return;
  }

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const result = await falAgentService.runAgentTurn(
      body as AgentRunRequest,
      controller.signal
    );
    res.json(result);
  } catch (error) {
    if (controller.signal.aborted) return;
    const err = formatErrorPayload(error);
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
    });
  }
});

agentRouter.post('/stream', requireFirebaseAuth, async (req, res) => {
  const uid = req.authUser!.uid;
  const body = req.body as Partial<AgentRunRequest> | undefined;

  if (!body || typeof body.prompt !== 'string' || !body.prompt.trim()) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'A non-empty prompt is required.',
    });
    return;
  }

  initSse(res);
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });

  try {
    const finalSnapshot = await falAgentService.streamAgentTurn(
      body as AgentRunRequest,
      (snapshot) => {
        sendSseEvent(res, 'snapshot', snapshot);
      },
      controller.signal
    );

    if (
      finalSnapshot &&
      getFirebaseAdminStatus().firestoreReady &&
      finalSnapshot.artifacts.length > 0
    ) {
      const repo = getStudioRepository();
      await Promise.allSettled(
        finalSnapshot.artifacts.map((artifact) =>
          repo.saveGeneration(uid, {
            id: artifact.id,
            prompt: artifact.prompt || body.prompt!.trim(),
            title: artifact.title,
            generationType: artifact.type === 'video' ? 'video' : 'image',
            model: artifact.model || String(body.model ?? 'auto'),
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

    sendSseEvent(res, 'done', finalSnapshot ?? { completed: true });
    res.end();
  } catch (error) {
    if (!controller.signal.aborted) {
      const err = formatErrorPayload(error);
      sendSseEvent(res, 'error', { error: err.code, message: err.message });
    }
    if (!res.writableEnded) {
      res.end();
    }
  }
});

agentRouter.post('/answer', requireFirebaseAuth, async (req, res) => {
  const body = req.body as
    | {
        responseId?: string;
        inputRequestId?: string;
        answer?: AgentAnswer;
        promptContext?: string;
      }
    | undefined;

  if (
    !body ||
    typeof body.responseId !== 'string' ||
    !body.responseId.trim() ||
    typeof body.inputRequestId !== 'string' ||
    !body.inputRequestId.trim() ||
    !body.answer
  ) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'responseId, inputRequestId, and answer are required.',
    });
    return;
  }

  initSse(res);
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });

  try {
    const finalSnapshot = await falAgentService.answerPendingInput(
      {
        responseId: body.responseId,
        inputRequestId: body.inputRequestId,
        answer: body.answer,
        promptContext: body.promptContext,
      },
      (snapshot) => {
        sendSseEvent(res, 'snapshot', snapshot);
      },
      controller.signal
    );
    sendSseEvent(res, 'done', finalSnapshot ?? { completed: true });
    res.end();
  } catch (error) {
    if (!controller.signal.aborted) {
      const err = formatErrorPayload(error);
      sendSseEvent(res, 'error', { error: err.code, message: err.message });
    }
    if (!res.writableEnded) {
      res.end();
    }
  }
});

agentRouter.post('/cancel', requireFirebaseAuth, async (req, res) => {
  const body = req.body as { responseId?: string } | undefined;
  if (!body || typeof body.responseId !== 'string' || !body.responseId.trim()) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'responseId is required.',
    });
    return;
  }

  try {
    await falAgentService.cancelResponse(body.responseId);
    res.json({ cancelled: true, responseId: body.responseId });
  } catch (error) {
    const err = formatErrorPayload(error);
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
    });
  }
});
