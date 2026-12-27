import { Router } from 'express';
import { getServerConfig } from '../config/env.ts';
import { AUTHORIZED_MODELS } from '../config/modelRegistry.ts';
import { falAgentService } from '../services/falAgentService.ts';
import { getFirebaseAdminStatus } from '../services/firebaseAdmin.ts';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const config = getServerConfig();
  const agentStatus = falAgentService.getStatus();
  const adminStatus = getFirebaseAdminStatus();

  res.json({
    status: 'ok',
    service: 'studiopilot-backend',
    phase: 2,
    agentSdkIntegrated: agentStatus.sdkIntegrated,
    falKeyConfigured: config.falKeyConfigured,
    reasoningConfigured: config.reasoningConfigured,
    reasoningProvider: config.reasoningProvider,
    authProvider: 'firebase',
    authConfigured: adminStatus.authReady,
    dbProvider: 'firestore',
    dbPersistentCloud: adminStatus.firestoreReady,
    authorizedModelsCount: AUTHORIZED_MODELS.length,
    timestamp: new Date().toISOString(),
  });
});
