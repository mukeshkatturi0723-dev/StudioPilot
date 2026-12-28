import { Router } from 'express';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.ts';
import {
  creativeAssistantService,
  type AssistantPlanRequest,
} from '../services/creativeAssistantService.ts';

export const assistantRouter = Router();

assistantRouter.post('/plan', requireFirebaseAuth, async (req, res) => {
  const body = req.body as Partial<AssistantPlanRequest> | undefined;
  const message = typeof body?.message === 'string' ? body.message.trim() : '';

  if (!message) {
    res.status(400).json({
      error: 'INVALID_REQUEST',
      message: 'A non-empty message is required.',
    });
    return;
  }

  if (message.length > 4000) {
    res.status(400).json({
      error: 'MESSAGE_TOO_LONG',
      message: 'Message exceeds the 4,000 character limit.',
    });
    return;
  }

  try {
    const plan = await creativeAssistantService.planTurn({
      message,
      history: Array.isArray(body?.history) ? body.history.slice(-10) : [],
      hasAttachments: Boolean(body?.hasAttachments),
      hasEditSource: Boolean(body?.hasEditSource),
      lastGeneratedPrompt:
        typeof body?.lastGeneratedPrompt === 'string'
          ? body.lastGeneratedPrompt.slice(0, 2000)
          : null,
      lastGeneratedImageUrl:
        typeof body?.lastGeneratedImageUrl === 'string'
          ? body.lastGeneratedImageUrl.slice(0, 2048)
          : null,
      clientDateIso:
        typeof body?.clientDateIso === 'string'
          ? body.clientDateIso.slice(0, 64)
          : undefined,
      season:
        body?.season === 'winter' ||
        body?.season === 'summer' ||
        body?.season === 'monsoon'
          ? body.season
          : undefined,
    });

    res.json(plan);
  } catch (err) {
    console.error('[Assistant] Failed to plan turn:', err);
    res.status(500).json({
      error: 'ASSISTANT_ERROR',
      message: 'Could not process your request right now.',
    });
  }
});
