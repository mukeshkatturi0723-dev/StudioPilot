import type { NextFunction, Request, Response } from 'express';
import { getFirebaseAdminAuth } from '../services/firebaseAdmin.ts';
import type { StudioAccountType } from '../services/types.ts';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  name: string;
  photoURL: string | null;
  emailVerified: boolean;
  signInProvider: string;
  accountType: StudioAccountType;
  isAnonymous: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: VerifiedFirebaseUser;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function deriveAccountType(provider: string): StudioAccountType {
  if (provider === 'anonymous') return 'anonymous';
  if (provider === 'google.com') return 'google';
  return 'email';
}

function mapDecodedToken(decoded: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  email_verified?: boolean;
  firebase?: { sign_in_provider?: string };
}): VerifiedFirebaseUser {
  const signInProvider = decoded.firebase?.sign_in_provider ?? 'anonymous';
  const isAnonymous = signInProvider === 'anonymous';
  const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
  const fallbackName = isAnonymous
    ? 'Guest Creator'
    : email
      ? email.split('@')[0]
      : 'Creator';
  const name =
    typeof decoded.name === 'string' && decoded.name.trim()
      ? decoded.name.trim()
      : fallbackName;
  const photoURL =
    typeof decoded.picture === 'string' && decoded.picture.startsWith('https://')
      ? decoded.picture
      : null;

  return {
    uid: decoded.uid,
    email,
    name,
    photoURL,
    emailVerified: Boolean(decoded.email_verified),
    signInProvider,
    accountType: deriveAccountType(signInProvider),
    isAnonymous,
  };
}

/**
 * Cryptographically verifies Firebase ID tokens using the Firebase Admin SDK.
 * Accepts BOTH Google-authenticated users and Firebase Anonymous Guest users.
 * Derives user identity STRICTLY from the verified token `uid` claim,
 * never trusting frontend-supplied user IDs.
 */
export async function requireFirebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const adminAuth = getFirebaseAdminAuth();
  if (!adminAuth) {
    res.status(503).json({
      error: 'AUTH_NOT_CONFIGURED',
      message:
        'Firebase Authentication is not configured on the server. Set FIREBASE_PROJECT_ID and server credentials.',
    });
    return;
  }

  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication token is required.',
    });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.authUser = mapDecodedToken(decoded);
    next();
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/id-token-expired') {
      res.status(401).json({
        error: 'TOKEN_EXPIRED',
        message: 'Your session has expired. Please refresh or sign in again.',
      });
      return;
    }
    if (code === 'auth/id-token-revoked') {
      res.status(401).json({
        error: 'TOKEN_REVOKED',
        message: 'Your session was revoked. Please sign in again.',
      });
      return;
    }
    res.status(401).json({
      error: 'INVALID_TOKEN',
      message: 'Your session token is invalid. Please sign in again.',
    });
  }
}

/**
 * Optional auth middleware: attaches `req.authUser` when a valid Firebase ID
 * token is present, without blocking unauthenticated public endpoints.
 */
export async function optionalFirebaseAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const adminAuth = getFirebaseAdminAuth();
  const token = extractBearerToken(req);
  if (!adminAuth || !token) {
    next();
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.authUser = mapDecodedToken(decoded);
  } catch {
    req.authUser = undefined;
  }
  next();
}
