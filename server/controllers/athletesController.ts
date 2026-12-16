import type { NextFunction, Request, Response } from 'express';
import { recordAuditTrail } from '../middlewares/auth.ts';
import {
  createAthlete,
  createAthleteDocument,
  createGuardian,
  createLgpdConsent,
  deactivateAthleteById,
  findAthleteById,
  listAthleteDocuments,
  listAthletes,
  listGuardiansByAthlete,
  listLgpdConsentsByAthlete,
  revokeLgpdConsent,
  updateAthlete,
  verifyAthleteDocument,
} from '../repositories/athletesRepository.ts';
import {
  createCareerSpell,
  createTrophy,
  deleteCareerSpell,
  deleteTrophy,
  listCareerSpells,
  listTrophies,
  updateCareerSpell,
} from '../repositories/careerRepository.ts';
import {
  findUserByEmail,
  resolveCategoryIdForBirthDate,
} from '../repositories/usersRepository.ts';
import type { CareerTier, TacticalPosition } from '../types/domain.ts';
import { encryptCpf } from '../utils/crypto.ts';
import { NotFoundError, ValidationError } from '../utils/errors.ts';
import {
  bufferToValidatedImageDataUri,
  validateImageStorageValue,
} from '../utils/imageValidation.ts';
import { parsePagination } from '../utils/pagination.ts';

export async function listAthletesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubCtx = req.clubContext!;
    const user = req.authUser!;
    const q = req.query as {
      page?: number;
      limit?: number;
      categoryId?: string;
      position?: TacticalPosition;
      search?: string;
      isFollowed?: boolean;
      activeOnly?: boolean;
    };

    const isOnlyGuardian =
      clubCtx.roles.length === 1 && clubCtx.roles[0] === 'responsavel_legal';

    const result = await listAthletes(
      {
        clubId: clubCtx.clubId,
        scopedCategoryIds: clubCtx.scopedCategoryIds,
        guardianUserId: isOnlyGuardian ? user.id : undefined,
        categoryId: q.categoryId,
        position: q.position,
        search: q.search,
        isFollowed: q.isFollowed,
        activeOnly: q.activeOnly,
      },
      parsePagination(q.page, q.limit),
    );

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getAthleteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const athlete = await findAthleteById(req.params.athleteId, req.clubContext!.clubId);
    if (!athlete) {
      throw new NotFoundError('Atleta não encontrado.', 'ATHLETE_NOT_FOUND');
    }
    await recordAuditTrail(req, {
      action: 'READ',
      resourceTable: 'athletes',
      resourceId: athlete.id,
      athleteId: athlete.id,
    });
    res.status(200).json({ data: athlete });
  } catch (err) {
    next(err);
  }
}

export async function createAthleteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubId = req.clubContext!.clubId;
    const validatedPhoto =
      req.body.photoStorageKey !== undefined
        ? validateImageStorageValue(req.body.photoStorageKey)
        : undefined;

    const resolvedCategoryId =
      req.body.primaryCategoryId ||
      (await resolveCategoryIdForBirthDate(clubId, req.body.birthDate));

    const created = await createAthlete({
      ...req.body,
      primaryCategoryId: resolvedCategoryId,
      photoStorageKey: validatedPhoto ?? null,
      clubId,
      createdByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'athletes',
      resourceId: created.id,
      athleteId: created.id,
      changesJson: {
        externalCode: created.externalCode,
        primaryPosition: created.primaryPosition,
        primaryCategoryId: created.primaryCategoryId,
      },
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateAthleteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const patch = { ...req.body };
    if (patch.photoStorageKey !== undefined) {
      patch.photoStorageKey = validateImageStorageValue(patch.photoStorageKey);
    }

    const updated = await updateAthlete(req.params.athleteId, req.clubContext!.clubId, patch);
    if (!updated) {
      throw new NotFoundError('Atleta não encontrado.', 'ATHLETE_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'athletes',
      resourceId: updated.id,
      athleteId: updated.id,
      changesJson: { updatedFields: Object.keys(req.body) },
    });

    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteAthleteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clubId = req.clubContext!.clubId;
    const deleted = await deactivateAthleteById(req.params.athleteId, clubId);
    if (!deleted) {
      throw new NotFoundError('Atleta não encontrado ou já excluído.', 'ATHLETE_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'athletes',
      resourceId: deleted.id,
      athleteId: deleted.id,
      changesJson: {
        fullName: deleted.fullName,
        externalCode: deleted.externalCode,
      },
    });

    res.status(200).json({ data: deleted });
  } catch (err) {
    next(err);
  }
}

export async function uploadAthletePhotoHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) {
      throw new ValidationError('Selecione uma foto PNG, JPEG ou WebP para o atleta.', 'FILE_REQUIRED');
    }
    const dataUri = bufferToValidatedImageDataUri(req.file.buffer);
    const updated = await updateAthlete(req.params.athleteId, req.clubContext!.clubId, {
      photoStorageKey: dataUri,
    });
    if (!updated) {
      throw new NotFoundError('Atleta não encontrado.', 'ATHLETE_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'athletes',
      resourceId: updated.id,
      athleteId: updated.id,
      changesJson: { updatedPhoto: true, sizeBytes: req.file.size },
    });

    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteAthletePhotoHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await updateAthlete(req.params.athleteId, req.clubContext!.clubId, {
      photoStorageKey: null,
    });
    if (!updated) {
      throw new NotFoundError('Atleta não encontrado.', 'ATHLETE_NOT_FOUND');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'athletes',
      resourceId: updated.id,
      athleteId: updated.id,
      changesJson: { removedPhoto: true },
    });

    res.status(200).json({ data: updated });
  } catch (err) {
    next(err);
  }
}

// --- Guardians & LGPD ---

export async function listGuardiansHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const guardians = await listGuardiansByAthlete(req.params.athleteId);
    await recordAuditTrail(req, {
      action: 'READ',
      resourceTable: 'athlete_guardians',
      athleteId: req.params.athleteId,
    });
    res.status(200).json({ data: guardians });
  } catch (err) {
    next(err);
  }
}

export async function createGuardianHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { cpf, ...rest } = req.body as {
      userId?: string | null;
      fullName: string;
      relationship: string;
      cpf?: string;
      email?: string | null;
      phone?: string | null;
      isPrimaryLegalGuardian?: boolean;
    };

    const cpfCrypto = cpf ? encryptCpf(cpf) : null;
    const normalizedEmail = rest.email ? rest.email.trim().toLowerCase() : null;

    let linkedUserId = rest.userId ?? null;
    if (!linkedUserId && normalizedEmail) {
      const existingUser = await findUserByEmail(normalizedEmail);
      if (existingUser) {
        linkedUserId = existingUser.id;
      }
    }

    const guardian = await createGuardian({
      athleteId: req.params.athleteId,
      userId: linkedUserId,
      fullName: rest.fullName,
      relationship: rest.relationship,
      cpfEncrypted: cpfCrypto?.encrypted ?? null,
      cpfHmacHash: cpfCrypto?.hmacHash ?? null,
      email: normalizedEmail,
      phone: rest.phone ?? null,
      isPrimaryLegalGuardian: rest.isPrimaryLegalGuardian ?? true,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'athlete_guardians',
      resourceId: guardian.id,
      athleteId: req.params.athleteId,
      changesJson: {
        relationship: guardian.relationship,
        hasCpfRegistered: guardian.hasCpfRegistered,
        cpfVaultConfigured: cpfCrypto ? cpfCrypto.vaultConfigured : null,
      },
    });

    res.status(201).json({ data: guardian });
  } catch (err) {
    next(err);
  }
}

export async function listLgpdConsentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const consents = await listLgpdConsentsByAthlete(req.params.athleteId);
    res.status(200).json({ data: consents });
  } catch (err) {
    next(err);
  }
}

export async function createLgpdConsentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await createLgpdConsent({
      ...req.body,
      athleteId: req.params.athleteId,
      signedIp: req.ctx?.ip ?? null,
      recordedByUserId: req.authUser!.id,
    });

    await recordAuditTrail(req, {
      action: 'CONSENT_CHANGE',
      resourceTable: 'athlete_lgpd_consents',
      resourceId: created.id,
      athleteId: req.params.athleteId,
      changesJson: { status: req.body.status, consentVersion: req.body.consentVersion },
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function revokeLgpdConsentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const revoked = await revokeLgpdConsent(
      req.params.consentId,
      req.params.athleteId,
      req.body.reason,
    );
    if (!revoked) {
      throw new NotFoundError('Termo LGPD não encontrado ou já revogado.');
    }

    await recordAuditTrail(req, {
      action: 'CONSENT_CHANGE',
      resourceTable: 'athlete_lgpd_consents',
      resourceId: req.params.consentId,
      athleteId: req.params.athleteId,
      changesJson: { revoked: true, reason: req.body.reason },
    });

    res.status(200).json({ data: { id: req.params.consentId, status: 'revogado' } });
  } catch (err) {
    next(err);
  }
}

// --- Documents ---

export async function listDocumentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const docs = await listAthleteDocuments(req.params.athleteId);
    res.status(200).json({ data: docs });
  } catch (err) {
    next(err);
  }
}

export async function createDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await createAthleteDocument({
      ...req.body,
      athleteId: req.params.athleteId,
    });

    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'athlete_documents',
      resourceId: created.id,
      athleteId: req.params.athleteId,
      changesJson: { documentType: req.body.documentType, title: req.body.title },
    });

    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function verifyDocumentHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ok = await verifyAthleteDocument(req.params.documentId, req.params.athleteId, {
      status: req.body.status,
      verifiedByUserId: req.authUser!.id,
      rejectionReason: req.body.rejectionReason ?? null,
    });
    if (!ok) {
      throw new NotFoundError('Documento não encontrado para o atleta.');
    }

    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'athlete_documents',
      resourceId: req.params.documentId,
      athleteId: req.params.athleteId,
      changesJson: { status: req.body.status },
    });

    res.status(200).json({ data: { id: req.params.documentId, status: req.body.status } });
  } catch (err) {
    next(err);
  }
}

// --- Career & Trophies ---

export async function listCareerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as { careerTier?: CareerTier };
    const spells = await listCareerSpells(req.params.athleteId, q.careerTier);
    const totalMatches = spells.reduce((acc, s) => acc + s.matchesPlayed, 0);
    const totalGoals = spells.reduce((acc, s) => acc + s.goalsScored, 0);

    res.status(200).json({
      data: spells,
      summary: { totalSpells: spells.length, totalMatches, totalGoals },
    });
  } catch (err) {
    next(err);
  }
}

export async function createCareerSpellHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await createCareerSpell({
      ...req.body,
      athleteId: req.params.athleteId,
    });
    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'athlete_career_spells',
      resourceId: created.id,
      athleteId: req.params.athleteId,
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateCareerSpellHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ok = await updateCareerSpell(req.params.spellId, req.params.athleteId, req.body);
    if (!ok) {
      throw new NotFoundError('Registro de carreira não encontrado.');
    }
    await recordAuditTrail(req, {
      action: 'UPDATE',
      resourceTable: 'athlete_career_spells',
      resourceId: req.params.spellId,
      athleteId: req.params.athleteId,
    });
    res.status(200).json({ data: { id: req.params.spellId, updated: true } });
  } catch (err) {
    next(err);
  }
}

export async function deleteCareerSpellHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ok = await deleteCareerSpell(req.params.spellId, req.params.athleteId);
    if (!ok) {
      throw new NotFoundError('Registro de carreira não encontrado.');
    }
    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'athlete_career_spells',
      resourceId: req.params.spellId,
      athleteId: req.params.athleteId,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function listTrophiesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trophies = await listTrophies(req.params.athleteId);
    const totalTitles = trophies.reduce((acc, t) => acc + t.titleCount, 0);
    res.status(200).json({
      data: trophies,
      summary: { totalCompetitions: trophies.length, totalTitles },
    });
  } catch (err) {
    next(err);
  }
}

export async function createTrophyHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await createTrophy({
      ...req.body,
      athleteId: req.params.athleteId,
    });
    await recordAuditTrail(req, {
      action: 'CREATE',
      resourceTable: 'athlete_trophies',
      resourceId: created.id,
      athleteId: req.params.athleteId,
    });
    res.status(201).json({ data: created });
  } catch (err) {
    next(err);
  }
}

export async function deleteTrophyHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ok = await deleteTrophy(req.params.trophyId, req.params.athleteId);
    if (!ok) {
      throw new NotFoundError('Troféu não encontrado.');
    }
    await recordAuditTrail(req, {
      action: 'DELETE',
      resourceTable: 'athlete_trophies',
      resourceId: req.params.trophyId,
      athleteId: req.params.athleteId,
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
