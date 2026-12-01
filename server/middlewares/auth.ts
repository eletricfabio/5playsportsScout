import type { NextFunction, Request, Response } from 'express';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { isTokenRevokedInCache } from '../cache/redis.ts';
import { env } from '../config/env.ts';
import {
  findAthleteById,
  hasActiveLgpdConsentForScope,
  isUserGuardianOfAthlete,
} from '../repositories/athletesRepository.ts';
import { insertAuditLog } from '../repositories/auditRepository.ts';
import {
  claimPendingInvitationsForUser,
  grantBootstrapAdminMembershipsIfEligible,
  listActiveMembershipsByUserId,
  touchUserLastLogin,
  upsertAndLinkFirebaseUser,
} from '../repositories/usersRepository.ts';
import type { AuditAction, LgpdScope, RbacRole } from '../types/domain.ts';
import {
  ForbiddenError,
  LgpdConsentRequiredError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
} from '../utils/errors.ts';

let firebaseApp: App | null = null;
let firebaseHasCert = false;

function stripQuotes(v: string): string {
  const trimmed = v.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getFirebaseAdminApp(): { app: App; hasCert: boolean } {
  if (firebaseApp) {
    return { app: firebaseApp, hasCert: firebaseHasCert };
  }

  const rawAuthDomain = stripQuotes(env.VITE_FIREBASE_AUTH_DOMAIN);
  const inferredProjectId = rawAuthDomain.endsWith('.firebaseapp.com')
    ? rawAuthDomain.slice(0, -'.firebaseapp.com'.length)
    : '';
  const projectId = stripQuotes(
    env.FIREBASE_PROJECT_ID ||
      env.VITE_FIREBASE_PROJECT_ID ||
      env.ID_DO_PROJETO_VITE_FIREBASE ||
      inferredProjectId,
  );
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
    // Public JWKS verification mode (validates RS256 signature, aud, iss and exp via Google public certs)
    firebaseApp = initializeApp({ projectId });
    firebaseHasCert = false;
  }

  return { app: firebaseApp, hasCert: firebaseHasCert };
}

function extractBearerToken(req: Request): string {
  const authHeader = req.header('authorization');
  if (!authHeader) {
    throw new UnauthorizedError('Cabeçalho Authorization Bearer ausente.');
  }
  const [scheme, token] = authHeader.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw new UnauthorizedError('Formato de Authorization inválido. Esperado: Bearer <ID_TOKEN>.');
  }
  return token.trim();
}

const ROLE_PRIORITY: Record<RbacRole, number> = {
  diretor: 1,
  coordenador_tecnico: 2,
  medico_fisiologia: 3,
  scout_analista: 4,
  responsavel_legal: 5,
};

export async function authenticateFirebaseUser(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const idToken = extractBearerToken(req);
    const { app, hasCert } = getFirebaseAdminApp();
    const shouldCheckRevoked = hasCert ? env.FIREBASE_CHECK_REVOKED_TOKENS : false;

    let decoded: DecodedIdToken;
    try {
      decoded = await getAuth(app).verifyIdToken(idToken, shouldCheckRevoked);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Token Firebase inválido.';
      if (message.includes('revoked')) {
        throw new UnauthorizedError('Sessão Firebase revogada. Faça login novamente.', 'TOKEN_REVOKED');
      }
      throw new UnauthorizedError('Token Firebase ID inválido ou expirado.', 'INVALID_ID_TOKEN');
    }

    if (await isTokenRevokedInCache(decoded.uid, decoded.iat)) {
      throw new UnauthorizedError('Sessão encerrada ou revogada.', 'TOKEN_REVOKED');
    }

    const email = (decoded.email ?? `${decoded.uid}@firebase.local`).trim().toLowerCase();
    const emailVerified = Boolean(decoded.email_verified);
    const fullName = typeof decoded.name === 'string' ? decoded.name : null;

    const dbUser = await upsertAndLinkFirebaseUser({
      firebaseUid: decoded.uid,
      email,
      fullName,
      emailVerified,
    });

    if (!dbUser.isActive) {
      throw new ForbiddenError(
        'Usuário desativado no 5Play Sports Scout.',
        'USER_INACTIVE',
      );
    }

    if (decoded.email) {
      await claimPendingInvitationsForUser({
        userId: dbUser.id,
        email: dbUser.email,
        emailVerified,
      });
      await grantBootstrapAdminMembershipsIfEligible({
        userId: dbUser.id,
        email: dbUser.email,
        emailVerified,
      });
    }

    const memberships = await listActiveMembershipsByUserId(dbUser.id);

    req.authUser = {
      id: dbUser.id,
      firebaseUid: dbUser.firebaseUid,
      email: dbUser.email,
      fullName: dbUser.fullName,
      professionalRegister: dbUser.professionalRegister,
      phone: dbUser.phone,
      isActive: dbUser.isActive,
      memberships,
    };

    // Non-blocking last login update
    touchUserLastLogin(dbUser.id).catch(() => undefined);

    next();
  } catch (err) {
    next(err);
  }
}

export function requireClubScope(req: Request, _res: Response, next: NextFunction): void {
  try {
    const user = req.authUser;
    if (!user) {
      throw new UnauthorizedError();
    }

    const clubIdHeader = req.header('x-club-id');
    const clubIdParam = typeof req.params.clubId === 'string' ? req.params.clubId : undefined;
    const clubIdQuery = typeof req.query.clubId === 'string' ? req.query.clubId : undefined;
    const requestedClubId = clubIdParam ?? clubIdHeader ?? clubIdQuery;

    if (!requestedClubId) {
      if (user.memberships.length === 1) {
        const only = user.memberships[0];
        req.clubContext = {
          clubId: only.clubId,
          categoryId: only.categoryId,
          roles: [only.role],
          primaryRole: only.role,
          scopedCategoryIds: only.categoryId ? [only.categoryId] : [],
        };
        next();
        return;
      }
      throw new ForbiddenError(
        'Selecione o clube ativo via cabeçalho X-Club-Id ou parâmetro clubId.',
        'CLUB_CONTEXT_REQUIRED',
      );
    }

    const matching = user.memberships.filter((m) => m.clubId === requestedClubId);
    if (matching.length === 0) {
      throw new ForbiddenError(
        'Usuário não possui vínculo ativo com o clube informado.',
        'CLUB_ACCESS_DENIED',
      );
    }

    const requestedCategoryId = req.header('x-category-id') ?? null;
    const hasGlobalCategoryAccess = matching.some((m) => m.categoryId === null);
    const scopedCategoryIds = hasGlobalCategoryAccess
      ? []
      : Array.from(new Set(matching.map((m) => m.categoryId).filter((v): v is string => Boolean(v))));

    if (
      requestedCategoryId &&
      scopedCategoryIds.length > 0 &&
      !scopedCategoryIds.includes(requestedCategoryId)
    ) {
      throw new ForbiddenError(
        'Vínculo do usuário não autoriza acesso à categoria solicitada.',
        'CATEGORY_ACCESS_DENIED',
      );
    }

    const roles = Array.from(new Set(matching.map((m) => m.role))).sort(
      (a, b) => ROLE_PRIORITY[a] - ROLE_PRIORITY[b],
    );

    req.clubContext = {
      clubId: requestedClubId,
      categoryId: requestedCategoryId,
      roles,
      primaryRole: roles[0],
      scopedCategoryIds,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRoles(...allowedRoles: RbacRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const ctx = req.clubContext;
      if (!ctx) {
        throw new ForbiddenError('Contexto de clube não resolvido.', 'CLUB_CONTEXT_REQUIRED');
      }
      const hasRole = ctx.roles.some((r) => allowedRoles.includes(r));
      if (!hasRole) {
        throw new ForbiddenError(
          `Perfil não autorizado para esta operação. Requerido: ${allowedRoles.join(', ')}.`,
          'INSUFFICIENT_ROLE',
        );
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAthleteAccess(options?: {
  lgpdScope?: LgpdScope;
  sensitiveHealth?: boolean;
}) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.authUser;
      const clubCtx = req.clubContext;
      if (!user || !clubCtx) {
        throw new UnauthorizedError();
      }

      const athleteId = req.params.athleteId;
      if (!athleteId) {
        throw new NotFoundError('Atleta não informado na rota.');
      }

      const athlete = await findAthleteById(athleteId, clubCtx.clubId);
      if (!athlete) {
        throw new NotFoundError('Atleta não encontrado no clube selecionado.', 'ATHLETE_NOT_FOUND');
      }

      // If user is ONLY responsavel_legal in this club, restrict strictly to linked athletes
      const isOnlyGuardian =
        clubCtx.roles.length === 1 && clubCtx.roles[0] === 'responsavel_legal';
      if (isOnlyGuardian) {
        const linked = await isUserGuardianOfAthlete(user.id, athlete.id);
        if (!linked) {
          throw new ForbiddenError(
            'Responsável legal só pode acessar dados do próprio atleta vinculado.',
            'GUARDIAN_ATHLETE_FORBIDDEN',
          );
        }
      } else if (
        clubCtx.scopedCategoryIds.length > 0 &&
        athlete.primaryCategoryId &&
        !clubCtx.scopedCategoryIds.includes(athlete.primaryCategoryId)
      ) {
        throw new ForbiddenError(
          'Atleta pertence a categoria fora do escopo autorizado para o usuário.',
          'CATEGORY_SCOPE_FORBIDDEN',
        );
      }

      // LGPD Art. 14 / Art. 11 check for minors or sensitive health scopes
      if (options?.lgpdScope && (athlete.isMinor || options.sensitiveHealth)) {
        const hasConsent = await hasActiveLgpdConsentForScope(athlete.id, options.lgpdScope);
        if (!hasConsent) {
          throw new LgpdConsentRequiredError(
            `Tratamento bloqueado pela LGPD: consentimento ativo obrigatório para '${options.lgpdScope}'.`,
            { athleteId: athlete.id, requiredScope: options.lgpdScope, isMinor: athlete.isMinor },
          );
        }
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

export async function recordAuditTrail(
  req: Request,
  params: {
    action: AuditAction;
    resourceTable: string;
    resourceId?: string | null;
    athleteId?: string | null;
    sensitiveHealthAccess?: boolean;
    changesJson?: Record<string, unknown>;
  },
): Promise<void> {
  await insertAuditLog({
    clubId: req.clubContext?.clubId ?? null,
    actorUserId: req.authUser?.id ?? null,
    actorFirebaseUid: req.authUser?.firebaseUid ?? null,
    actorRole: req.clubContext?.primaryRole ?? null,
    action: params.action,
    resourceTable: params.resourceTable,
    resourceId: params.resourceId ?? null,
    athleteId: params.athleteId ?? null,
    sensitiveHealthAccess: params.sensitiveHealthAccess ?? false,
    requestIp: req.ctx?.ip ?? null,
    userAgent: req.ctx?.userAgent ?? null,
    requestId: req.ctx?.requestId ?? null,
    changesJson: params.changesJson ?? {},
  }).catch((err) => {
    console.error('[LGPD Audit Log Write Error]', err instanceof Error ? err.message : err);
  });
}
