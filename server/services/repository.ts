import { getFirebaseAdminStatus } from './firebaseAdmin.ts';
import {
  firestoreRepository,
  type FirestoreRepository,
} from './firestoreRepository.ts';

/**
 * Returns the active Cloud Firestore repository backed by Firebase Admin SDK.
 * SQLite has been removed from active application execution.
 */
export function getStudioRepository(): FirestoreRepository {
  return firestoreRepository;
}

export function getRepositoryStatus() {
  const status = getFirebaseAdminStatus();
  return {
    provider: 'firestore' as const,
    persistentCloud: status.firestoreReady,
    credentialSource: status.credentialSource,
  };
}
