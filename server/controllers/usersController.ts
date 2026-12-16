import type { NextFunction, Request, Response } from 'express';
import { markUserTokensRevokedInCache } from '../cache/redis.ts';
import { recordAuditTrail } from '../middlewares/auth.ts';
import {
  createClubInvitation,
  createClubWithDirector,
  deactivateClubById,
  findClubInvitationById,
  findClubSummaryById,
  grantClubMembership,
  listActiveMembershipsByUserId,
  listClubCategories,
  listClubInvitations,
  listClubMemberships,
  listUserAccessibleClubs,
  revokeClubInvitation,
  revokeClubMembership,
  syncFirebaseSessionUser,
  updateClubDetails,
  updateClubLogo,
  updateUserProfile,
} from '../repositories/usersRepository.ts';
import { dispatchClubInvitationEmail } from '../services/emailService.ts';
import type { RbacRole } from '../types/domain.ts';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../utils/errors.ts';
import {
  bufferToValidatedImageDataUri,
  validateImageStorageValue,
} from '../utils/imageValidation.ts';

export async function syncSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.firebaseIdentity) {
      throw new UnauthorizedError();
    }
    const synced = await syncFirebaseSessionUser(req.firebaseIdentity);
    req.authUser = synced.user;

    await recordAuditTrail(req, {
      action: 'LOGIN',
      resourceTable: 'users',
      resourceId: synced.user.id,
      changesJson: {
        provider: synced.session.signInProvider,
        emailVerified: synced.session.emailVerified,
        newlyClaimedInvitations: synced.session.newlyClaimedInvitations,
      },
    });

    res.status(200).json({ data: synced });
  } catch (err) {
    next(err);
  }
}

export async function logoutSessionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.firebaseIdentity) {
      throw new UnauthorizedError();
    }
    await markUserTokensRevokedInCache(req.firebaseIdentity.firebaseUid);
    res.status(200).json({ data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
}

export async function getMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.firebaseIdentity) {
      throw new UnauthorizedError();
    }
    const synced = await syncFirebaseSessionUser(req.firebaseIdentity);
    req.authUser = synced.user;
    res.status(200).json({ data: synced.user });
  } catch (err) {
    next(err);
  }
}

export async function patchMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }
    const updated = await updateUserProfile(req.authUser.id, req.body);
    if (!updated) {
      throw new NotFoundError('Usuário não encontrado.');
    }
    const memberships = await listActiveMembershipsByUserId(updated.id);
    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'users',
      resourceId: updated.id,
      changesJson: { updatedFields: Object.keys(req.body) },
    });
    res.status(200).json({
      data: {
        id: updated.id,
        firebaseUid: updated.firebaseUid,
        email: updated.email,
        fullName: updated.fullName,
        professionalRegister: updated.professionalRegister,
        phone: updated.phone,
        isActive: updated.isActive,
        memberships,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listMyClubsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }
    const clubs = await listUserAccessibleClubs(req.authUser.id);
    res.status(200).json({ data: clubs });
  } catch (err) {
    next(err);
  }
}

interface ClubRequestPayload {
  name?: string;
  shortCode?: string;
  country?: string;
  city?: string | null;
  stateUf?: string | null;
  logoStorageKey?: string | null;
  legalName?: string | null;
  cnpj?: string | null;
  isSaf?: boolean;
  clubSize?: string | null;
  competitionSeries?: string | null;
  competitionDivision?: string | null;
  accessTier?: string | null;
  responsibleName?: string | null;
  responsibleRole?: string | null;
  responsiblePhone?: string | null;
  responsibleEmail?: string | null;
  postalCode?: string | null;
  streetAddress?: string | null;
  addressNumber?: string | null;
  addressComplement?: string | null;
  neighborhood?: string | null;
  trainingCenterName?: string | null;
  trainingCenterAddress?: string | null;
}

export async function createOnboardingClubHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }
    const body = req.body as ClubRequestPayload & {
      name: string;
      shortCode: string;
      country: string;
    };

    const validatedLogo = validateImageStorageValue(body.logoStorageKey ?? null);

    const club = await createClubWithDirector({
      name: body.name,
      shortCode: body.shortCode,
      country: body.country || 'Brasil',
      city: body.city ?? null,
      stateUf: body.stateUf ? body.stateUf.toUpperCase() : null,
      logoStorageKey: validatedLogo,
      legalName: body.legalName ?? null,
      cnpj: body.cnpj ?? null,
      isSaf: body.isSaf ?? false,
      clubSize: body.clubSize ?? null,
      competitionSeries: body.competitionSeries ?? null,
      competitionDivision: body.competitionDivision ?? null,
      accessTier: body.accessTier ?? null,
      responsibleName: body.responsibleName ?? null,
      responsibleRole: body.responsibleRole ?? null,
      responsiblePhone: body.responsiblePhone ?? null,
      responsibleEmail: body.responsibleEmail ?? null,
      postalCode: body.postalCode ?? null,
      streetAddress: body.streetAddress ?? null,
      addressNumber: body.addressNumber ?? null,
      addressComplement: body.addressComplement ?? null,
      neighborhood: body.neighborhood ?? null,
      trainingCenterName: body.trainingCenterName ?? null,
      trainingCenterAddress: body.trainingCenterAddress ?? null,
      directorUserId: req.authUser.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'clubs',
      resourceId: club.id,
      changesJson: {
        name: club.name,
        shortCode: club.shortCode,
        isSaf: club.isSaf,
        hasLogo: Boolean(validatedLogo),
        onboardingDirectorUserId: req.authUser.id,
      },
    });

    res.status(201).json({ data: club });
  } catch (err) {
    next(err);
  }
}

export async function createManagedClubHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }

    const eligibleRoles = req.authUser.memberships.filter(
      (m) => m.isActive && (m.role === 'diretor' || m.role === 'coordenador_tecnico'),
    );
    if (eligibleRoles.length === 0) {
      throw new ForbiddenError(
        'Apenas Diretores ou Coordenadores Técnicos podem cadastrar novos clubes.',
        'INSUFFICIENT_ROLE',
      );
    }

    const creatorRole: 'diretor' | 'coordenador_tecnico' = eligibleRoles.some(
      (m) => m.role === 'diretor',
    )
      ? 'diretor'
      : 'coordenador_tecnico';

    const body = req.body as ClubRequestPayload & {
      name: string;
      shortCode: string;
      country: string;
    };

    const validatedLogo = validateImageStorageValue(body.logoStorageKey ?? null);

    const club = await createClubWithDirector({
      name: body.name,
      shortCode: body.shortCode,
      country: body.country || 'Brasil',
      city: body.city ?? null,
      stateUf: body.stateUf ? body.stateUf.toUpperCase() : null,
      logoStorageKey: validatedLogo,
      legalName: body.legalName ?? null,
      cnpj: body.cnpj ?? null,
      isSaf: body.isSaf ?? false,
      clubSize: body.clubSize ?? null,
      competitionSeries: body.competitionSeries ?? null,
      competitionDivision: body.competitionDivision ?? null,
      accessTier: body.accessTier ?? null,
      responsibleName: body.responsibleName ?? null,
      responsibleRole: body.responsibleRole ?? null,
      responsiblePhone: body.responsiblePhone ?? null,
      responsibleEmail: body.responsibleEmail ?? null,
      postalCode: body.postalCode ?? null,
      streetAddress: body.streetAddress ?? null,
      addressNumber: body.addressNumber ?? null,
      addressComplement: body.addressComplement ?? null,
      neighborhood: body.neighborhood ?? null,
      trainingCenterName: body.trainingCenterName ?? null,
      trainingCenterAddress: body.trainingCenterAddress ?? null,
      directorUserId: req.authUser.id,
      creatorRole,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'clubs',
      resourceId: club.id,
      changesJson: {
        name: club.name,
        shortCode: club.shortCode,
        isSaf: club.isSaf,
        hasLogo: Boolean(validatedLogo),
        creatorRole,
      },
    });

    res.status(201).json({ data: club });
  } catch (err) {
    next(err);
  }
}

export async function updateClubHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubId = req.clubContext!.clubId;
    const body = req.body as ClubRequestPayload;

    const validatedLogo =
      body.logoStorageKey !== undefined ? validateImageStorageValue(body.logoStorageKey) : undefined;

    const updated = await updateClubDetails(clubId, {
      name: body.name,
      shortCode: body.shortCode,
      country: body.country,
      city: body.city,
      stateUf: body.stateUf,
      logoStorageKey: validatedLogo,
      legalName: body.legalName,
      cnpj: body.cnpj,
      isSaf: body.isSaf,
      clubSize: body.clubSize,
      competitionSeries: body.competitionSeries,
      competitionDivision: body.competitionDivision,
      accessTier: body.accessTier,
      responsibleName: body.responsibleName,
      responsibleRole: body.responsibleRole,
      responsiblePhone: body.responsiblePhone,
      responsibleEmail: body.responsibleEmail,
      postalCode: body.postalCode,
      streetAddress: body.streetAddress,
      addressNumber: body.addressNumber,
      addressComplement: body.addressComplement,
      neighborhood: body.neighborhood,
      trainingCenterName: body.trainingCenterName,
      trainingCenterAddress: body.trainingCenterAddress,
    });

    if (!updated) {
      throw new NotFoundError('Clube não encontrado ou já desativado.', 'CLUB_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'clubs',
      resourceId: clubId,
      changesJson: {
        updatedFields: Object.keys(body),
        name: updated.name,
        shortCode: updated.shortCode,
      },
    });

    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteClubHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubId = req.clubContext!.clubId;
    const deleted = await deactivateClubById(clubId);
    if (!deleted) {
      throw new NotFoundError('Clube não encontrado ou já excluído.', 'CLUB_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'clubs',
      resourceId: clubId,
      changesJson: {
        deactivated: true,
        name: deleted.name,
        shortCode: deleted.shortCode,
      },
    });

    res.status(200).json({
      data: {
        id: deleted.id,
        name: deleted.name,
        shortCode: deleted.shortCode,
        deleted: true,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadClubLogoHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) {
      throw new ValidationError('Selecione uma imagem PNG, JPEG ou WebP para o logotipo.', 'FILE_REQUIRED');
    }
    const clubId = req.clubContext!.clubId;
    const dataUri = bufferToValidatedImageDataUri(req.file.buffer);
    const updated = await updateClubLogo(clubId, dataUri);
    if (!updated) {
      throw new NotFoundError('Clube não encontrado.', 'CLUB_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'clubs',
      resourceId: clubId,
      changesJson: { updatedLogo: true, sizeBytes: req.file.size },
    });

    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteClubLogoHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubId = req.clubContext!.clubId;
    const updated = await updateClubLogo(clubId, null);
    if (!updated) {
      throw new NotFoundError('Clube não encontrado.', 'CLUB_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'clubs',
      resourceId: clubId,
      changesJson: { removedLogo: true },
    });

    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

export async function listClubCategoriesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const categories = await listClubCategories(req.clubContext!.clubId);
    res.status(200).json({ data: categories });
  } catch (err) {
    next(err);
  }
}

export async function listMembershipsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const memberships = await listClubMemberships(req.clubContext!.clubId);
    res.status(200).json({ data: memberships });
  } catch (err) {
    next(err);
  }
}

export async function grantMembershipHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const body = req.body as { userId: string; categoryId: string | null; role: RbacRole };
    const created = await grantClubMembership({
      userId: body.userId,
      clubId: req.clubContext!.clubId,
      categoryId: body.categoryId ?? null,
      role: body.role,
      grantedByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'user_club_memberships',
      resourceId: created.id,
      changesJson: { targetUserId: body.userId, role: body.role, categoryId: body.categoryId },
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function revokeMembershipHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const outcome = await revokeClubMembership(req.params.membershipId, req.clubContext!.clubId);
    if (outcome === 'not_found') {
      throw new NotFoundError('Vínculo de usuário não encontrado ou já revogado.');
    }
    if (outcome === 'last_director') {
      throw new ConflictError(
        'Não é possível remover o último Diretor ativo do clube.',
        'LAST_DIRECTOR_PROTECTED',
      );
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'user_club_memberships',
      resourceId: req.params.membershipId,
      changesJson: { revoked: true },
    });

    res.status(200).json({ data: { id: req.params.membershipId, revoked: true } });
  } catch (err) {
    next(err);
  }
}

export async function listClubInvitationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const invitations = await listClubInvitations(req.clubContext!.clubId);
    res.status(200).json({ data: invitations });
  } catch (err) {
    next(err);
  }
}

export async function createClubInvitationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubId = req.clubContext!.clubId;
    const body = req.body as { email: string; categoryId: string | null; role: RbacRole };
    const created = await createClubInvitation({
      clubId,
      email: body.email,
      categoryId: body.categoryId ?? null,
      role: body.role,
      invitedByUserId: req.authUser!.id,
    });

    const [club, invitation] = await Promise.all([
      findClubSummaryById(clubId),
      findClubInvitationById(created.id, clubId),
    ]);

    const emailDelivery = await dispatchClubInvitationEmail({
      req,
      toEmail: body.email.trim().toLowerCase(),
      clubName: club?.name || 'Clube 5Play',
      clubShortCode: club?.shortCode || '5PLAY',
      role: body.role,
      categoryName: invitation?.categoryName ?? null,
      inviterName: req.authUser!.fullName,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'club_email_invitations',
      resourceId: created.id,
      changesJson: {
        email: body.email.toLowerCase(),
        role: body.role,
        categoryId: body.categoryId,
        emailSent: emailDelivery.sent,
        emailProvider: emailDelivery.provider,
      },
    });

    res.status(201).json({
      data: {
        id: created.id,
        emailDelivery,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function resendClubInvitationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubId = req.clubContext!.clubId;
    const invitation = await findClubInvitationById(req.params.invitationId, clubId);
    if (!invitation || invitation.status !== 'pendente') {
      throw new NotFoundError('Convite pendente não encontrado para reenvio.');
    }

    const club = await findClubSummaryById(clubId);
    const emailDelivery = await dispatchClubInvitationEmail({
      req,
      toEmail: invitation.email,
      clubName: club?.name || 'Clube 5Play',
      clubShortCode: club?.shortCode || '5PLAY',
      role: invitation.role,
      categoryName: invitation.categoryName,
      inviterName: req.authUser!.fullName,
    });

    res.status(200).json({
      data: {
        id: invitation.id,
        emailDelivery,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function revokeClubInvitationHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const revoked = await revokeClubInvitation(req.params.invitationId, req.clubContext!.clubId);
    if (!revoked) {
      throw new NotFoundError('Convite não encontrado ou já processado.');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'club_email_invitations',
      resourceId: req.params.invitationId,
      changesJson: { status: 'revogado' },
    });

    res.status(200).json({ data: { id: req.params.invitationId, revoked: true } });
  } catch (err) {
    next(err);
  }
}
