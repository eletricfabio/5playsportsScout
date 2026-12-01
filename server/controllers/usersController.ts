import type { NextFunction, Request, Response } from 'express';
import { recordAuditTrail } from '../middlewares/auth.ts';
import {
  grantClubMembership,
  listClubCategories,
  listClubMemberships,
  listUserAccessibleClubs,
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
