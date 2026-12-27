import { createStudioApp } from './app.ts';
import { getServerConfig } from './config/env.ts';
import { AUTHORIZED_MODELS } from './config/modelRegistry.ts';
import { getFirebaseAdminStatus } from './services/firebaseAdmin.ts';

const config = getServerConfig();
const adminStatus = getFirebaseAdminStatus();
const app = createStudioApp();

const server = app.listen(config.port, () => {
  console.log(
    `[StudioPilot Backend] Listening on http://localhost:${config.port} (Models: ${AUTHORIZED_MODELS.length} | FAL_KEY: ${config.falKeyConfigured} | Firebase Auth: ${adminStatus.authReady} | Firestore: ${adminStatus.firestoreReady})`
  );
});

function shutdown(signal: string) {
  console.log(`[StudioPilot Backend] Received ${signal}, shutting down...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
