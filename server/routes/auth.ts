import { Router } from 'express';
import { getServerConfig } from '../config/env.ts';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.ts';
import { getFirebaseAdminAuth, getFirebaseAdminStatus } from '../services/firebaseAdmin.ts';
import { FirestoreNotConfiguredError } from '../services/firestoreRepository.ts';
import { getRepositoryStatus, getStudioRepository } from '../services/repository.ts';

export const authRouter = Router();

/**
 * Returns public Firebase Auth & Firestore configuration status (zero secrets).
 */
authRouter.get('/status', (_req, res) => {
  const config = getServerConfig();
  const adminStatus = getFirebaseAdminStatus();
  res.json({
    provider: 'firebase',
    authConfigured: adminStatus.authReady,
    projectIdConfigured: Boolean(config.firebaseProjectId),
    firestoreReady: adminStatus.firestoreReady,
    dbProvider: 'firestore',
    dbPersistentCloud: adminStatus.firestoreReady,
  });
});

/**
 * Returns (or creates on first sign-in) the verified user's Firestore profile.
 * Identity is strictly derived from the Firebase Admin SDK verified ID token (`uid`).
 * Works for both Google users and Firebase Anonymous Guest users.
 */
authRouter.get('/me', requireFirebaseAuth, async (req, res) => {
  const claims = req.authUser!;
  const repo = getStudioRepository();
  const repoStatus = getRepositoryStatus();

  try {
    let profile = await repo.getProfile(claims.uid);
    if (!profile) {
      profile = await repo.upsertProfile({
        uid: claims.uid,
        email: claims.email,
        displayName: claims.name,
        photoURL: claims.photoURL,
        accountType: claims.accountType,
        emailVerified: claims.emailVerified,
      });
    } else if (
      profile.accountType === 'anonymous' &&
      claims.accountType !== 'anonymous'
    ) {
      // Guest account was upgraded via Firebase account linking (same UID!)
      profile = await repo.upsertProfile({
        uid: claims.uid,
        email: claims.email,
        displayName: claims.name || profile.displayName,
        photoURL: claims.photoURL ?? profile.photoURL,
        accountType: claims.accountType,
        emailVerified: claims.emailVerified,
      });
    }

    res.json({
      authenticated: true,
      user: profile,
      dbProvider: repoStatus.provider,
      dbPersistentCloud: repoStatus.persistentCloud,
    });
  } catch (err) {
    if (err instanceof FirestoreNotConfiguredError) {
      res.status(503).json({
        error: err.code,
        message: err.message,
      });
      return;
    }
    console.error('[Auth] Failed to load profile:', err);
    res.status(500).json({
      error: 'PROFILE_LOAD_ERROR',
      message: 'Could not load your account profile.',
    });
  }
});

/**
 * Updates allowed profile fields for the authenticated Firebase user.
 * Never allows changing `uid` or spoofing another user's account.
 */
authRouter.patch('/profile', requireFirebaseAuth, async (req, res) => {
  const claims = req.authUser!;
  const repo = getStudioRepository();
  const body = req.body as
    | {
        name?: string;
        displayName?: string;
        onboardingCompleted?: boolean;
      }
    | undefined;

  const requestedName =
    typeof body?.displayName === 'string' && body.displayName.trim()
      ? body.displayName.trim()
      : typeof body?.name === 'string' && body.name.trim()
        ? body.name.trim()
        : claims.name;

  try {
    const profile = await repo.upsertProfile({
      uid: claims.uid,
      email: claims.email,
      displayName: requestedName,
      photoURL: claims.photoURL,
      accountType: claims.accountType,
      emailVerified: claims.emailVerified,
      onboardingCompleted:
        typeof body?.onboardingCompleted === 'boolean'
          ? body.onboardingCompleted
          : undefined,
    });

    res.json({ user: profile });
  } catch (err) {
    if (err instanceof FirestoreNotConfiguredError) {
      res.status(503).json({
        error: err.code,
        message: err.message,
      });
      return;
    }
    console.error('[Auth] Failed to update profile:', err);
    res.status(500).json({
      error: 'PROFILE_UPDATE_ERROR',
      message: 'Could not update your profile.',
    });
  }
});

/**
 * Permanently deletes the verified user's Firestore data and Firebase Auth account.
 * Strictly requires a verified Firebase ID token and never exposes admin credentials.
 */
authRouter.delete('/account', requireFirebaseAuth, async (req, res) => {
  const uid = req.authUser!.uid;
  const repo = getStudioRepository();
  const adminStatus = getFirebaseAdminStatus();
  let firestoreDeleted = false;
  let authDeleted = false;

  try {
    if (adminStatus.firestoreReady) {
      await repo.deleteAllUserData(uid);
      firestoreDeleted = true;
    }

    const adminAuth = getFirebaseAdminAuth();
    if (adminAuth && adminStatus.credentialSource !== 'none') {
      await adminAuth.deleteUser(uid);
      authDeleted = true;
    }

    if (!firestoreDeleted && !authDeleted) {
      res.status(503).json({
        error: 'ACCOUNT_DELETE_REQUIRES_ADMIN',
        message:
          'Server Firebase Admin credentials are not configured yet. Configure GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_SERVICE_ACCOUNT_JSON on the backend to enable permanent server-side deletion.',
      });
      return;
    }

    res.json({
      ok: true,
      firestoreDeleted,
      authDeleted,
    });
  } catch (err) {
    console.error('[Auth] Failed to delete account:', err);
    res.status(500).json({
      error: 'ACCOUNT_DELETE_FAILED',
      message: 'Could not permanently delete your account right now. Please try again.',
    });
  }
});
