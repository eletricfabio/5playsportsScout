import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { isTokenRevokedInCache } from '../cache/redis.ts';
import { env } from '../config/env.ts';
import type { VerifiedFirebaseIdentity } from '../types/domain.ts';
import { ForbiddenError, ServiceUnavailableError, UnauthorizedError } from '../utils/errors.ts';

let firebaseApp: App | null = null;
let firebaseHasCert = false;

function stripQuotes(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function resolveFirebaseProjectId(): string {
  const rawAuthDomain = stripQuotes(env.VITE_FIREBASE_AUTH_DOMAIN);
  const inferredFromAuthDomain = rawAuthDomain.endsWith('.firebaseapp.com')
    ? rawAuthDomain.slice(0, -'.firebaseapp.com'.length)
    : '';

  return stripQuotes(
    env.FIREBASE_PROJECT_ID ||
      env.VITE_FIREBASE_PROJECT_ID ||
      env.ID_DO_PROJETO_VITE_FIREBASE ||
      inferredFromAuthDomain,
  );
}

function getFirebaseAdminApp(): { app: App; hasCert: boolean } {
  if (firebaseApp) {
    return { app: firebaseApp, hasCert: firebaseHasCert };
  }

  const projectId = resolveFirebaseProjectId();
  const clientEmail = stripQuotes(env.FIREBASE_CLIENT_EMAIL);
  const rawPrivateKey = stripQuotes(env.FIREBASE_PRIVATE_KEY);

  const hasValidCert = Boolean(
    projectId &&
      clientEmail &&
      rawPrivateKey &&
      !projectId.includes('my-firebase') &&
      !rawPrivateKey.includes('REPLACE_WITH'),
  );

  const existing = getApps();
  if (existing.length > 0) {
    firebaseApp = existing[0];
    firebaseHasCert = hasValidCert;
    return { app: firebaseApp, hasCert: firebaseHasCert };
  }

  if (!projectId || projectId.includes('my-firebase')) {
    throw new ServiceUnavailableError(
      'Firebase Admin SDK não configurado. Defina FIREBASE_PROJECT_ID (ou VITE_FIREBASE_PROJECT_ID) no ambiente.',
      'FIREBASE_AUTH_NOT_CONFIGURED',
    );
  }

  if (hasValidCert) {
    const privateKey = rawPrivateKey.replace(/\\n/g, '\n');
    firebaseApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
    firebaseHasCert = true;
  } else {
    // Public JWKS verification mode (validates RS256 signature, aud, iss and exp via Google certs)
    firebaseApp = initializeApp({ projectId });
    firebaseHasCert = false;
  }

  return { app: firebaseApp, hasCert: firebaseHasCert };
}

export async function verifyFirebaseBearerToken(
  idToken: string,
): Promise<VerifiedFirebaseIdentity> {
  const { app, hasCert } = getFirebaseAdminApp();
  const shouldCheckRevoked = hasCert ? env.FIREBASE_CHECK_REVOKED_TOKENS : false;

  let decoded: DecodedIdToken;
  try {
    decoded = await getAuth(app).verifyIdToken(idToken, shouldCheckRevoked);
  } catch (err) {
    const errCode =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: string }).code)
        : '';
    const message = err instanceof Error ? err.message : 'Token Firebase inválido.';

    if (errCode === 'auth/id-token-revoked' || message.includes('revoked')) {
      throw new UnauthorizedError(
        'Sessão Firebase revogada. Faça login novamente.',
        'TOKEN_REVOKED',
      );
    }
    if (errCode === 'auth/id-token-expired' || message.includes('expired')) {
      throw new UnauthorizedError(
        'Token Firebase expirado. Atualizando sessão...',
        'TOKEN_EXPIRED',
      );
    }
    throw new UnauthorizedError('Token Firebase ID inválido ou expirado.', 'INVALID_ID_TOKEN');
  }

  if (await isTokenRevokedInCache(decoded.uid, decoded.iat)) {
    throw new UnauthorizedError('Sessão encerrada ou revogada.', 'TOKEN_REVOKED');
  }

  const normalizedEmail = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new ForbiddenError(
      'Sua conta Firebase precisa possuir um endereço de e-mail válido para acessar os clubes.',
      'EMAIL_REQUIRED',
    );
  }

  const signInProvider =
    typeof decoded.firebase?.sign_in_provider === 'string'
      ? decoded.firebase.sign_in_provider
      : null;

  return {
    firebaseUid: decoded.uid,
    email: normalizedEmail,
    emailVerified: Boolean(decoded.email_verified),
    fullName: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim() : null,
    signInProvider,
    issuedAtSeconds: decoded.iat,
  };
}
