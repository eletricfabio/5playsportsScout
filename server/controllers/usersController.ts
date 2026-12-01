import type { NextFunction, Request, Response } from 'express';
import { recordAuditTrail } from '../middlewares/auth.ts';
import {
  createClubInvitation,
  createClubWithDirector,
  grantClubMembership,
  listClubCategories,
  listClubInvitations,
  listClubMemberships,
  listUserAccessibleClubs,
  revokeClubInvitation,
  revokeClubMembership,
  updateUserProfile,
} from '../repositories/usersRepository.ts';
import type { RbacRole } from '../types/domain.ts';
import { NotFoundError, UnauthorizedError } from '../utils/errors.ts';

export async function getMeHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }
    res.status(200).json({ data: req.authUser });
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
    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'users',
      resourceId: req.authUser.id,
      changesJson: { updatedFields: Object.keys(req.body) },
    });
    res.status(200).json({ data: updated });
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

export async function createOnboardingClubHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.authUser) {
      throw new UnauthorizedError();
    }
    const body = req.body as {
      name: string;
      shortCode: string;
      country: string;
      city: string | null;
      stateUf: string | null;
    };

    const club = await createClubWithDirector({
      name: body.name,
      shortCode: body.shortCode,
      country: body.country || 'Brasil',
      city: body.city ?? null,
      stateUf: body.stateUf ? body.stateUf.toUpperCase() : null,
      directorUserId: req.authUser.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'clubs',
      resourceId: club.id,
      changesJson: {
        name: club.name,
        shortCode: club.shortCode,
        onboardingDirectorUserId: req.authUser.id,
      },
    });

    res.status(201).json({ data: club });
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
    const revoked = await revokeClubMembership(req.params.membershipId, req.clubContext!.clubId);
    if (!revoked) {
      throw new NotFoundError('Vínculo de usuário não encontrado ou já revogado.');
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
    const body = req.body as { email: string; categoryId: string | null; role: RbacRole };
    const created = await createClubInvitation({
      clubId: req.clubContext!.clubId,
      email: body.email,
      categoryId: body.categoryId ?? null,
      role: body.role,
      invitedByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'club_email_invitations',
      resourceId: created.id,
      changesJson: {
        email: body.email.toLowerCase(),
        role: body.role,
        categoryId: body.categoryId,
      },
    });

    res.status(201).json({ data: created });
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
