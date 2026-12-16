import { Router } from 'express';
import multer from 'multer';
import {
  createAthleteHandler,
  createCareerSpellHandler,
  createDocumentHandler,
  createGuardianHandler,
  createLgpdConsentHandler,
  createTrophyHandler,
  deleteAthleteHandler,
  deleteAthletePhotoHandler,
  deleteCareerSpellHandler,
  deleteTrophyHandler,
  getAthleteHandler,
  listAthletesHandler,
  listCareerHandler,
  listDocumentsHandler,
  listGuardiansHandler,
  listLgpdConsentsHandler,
  listTrophiesHandler,
  revokeLgpdConsentHandler,
  updateAthleteHandler,
  updateCareerSpellHandler,
  uploadAthletePhotoHandler,
  verifyDocumentHandler,
} from '../controllers/athletesController.ts';
import {
  createAnamnesisHandler,
  createBioimpedanceHandler,
  createInjuryHandler,
  deleteBioimpedanceHandler,
  getReadinessSummaryHandler,
  listAnamnesisHandler,
  listBioimpedanceHandler,
  listInjuriesHandler,
  updateBioimpedanceHandler,
  updateInjuryHandler,
} from '../controllers/clinicalController.ts';
import {
  getImportBatchErrorsHandler,
  getImportBatchHandler,
  healthCheckHandler,
  listAuditLogsHandler,
  listImportBatchesHandler,
  recalculateAnalyticsHandler,
  statusCheckHandler,
  uploadImportHandler,
} from '../controllers/operationsController.ts';
import {
  createAthleteMatchHandler,
  createFinishingEventHandler,
  createGrowthHandler,
  deleteFinishingEventHandler,
  deleteGrowthHandler,
  deleteMatchHandler,
  getAthleteScoutMetricsHandler,
  getMatchDetailHandler,
  listAthleteMatchesHandler,
  listGrowthHandler,
  updateGrowthHandler,
  updateMatchHandler,
} from '../controllers/performanceController.ts';
import {
  createPhysicalSessionsHandler,
  deletePhysicalSessionHandler,
  getAthletePhysicalAnalysisHandler,
  getPhysicalOverviewHandler,
  getPhysicalReferencesHandler,
  parsePhysicalFileHandler,
  upsertPhysicalReferenceHandler,
} from '../controllers/physicalController.ts';
import {
  createScheduleEventHandler,
  deleteScheduleEventHandler,
  getScheduleOverviewHandler,
  updateScheduleEventHandler,
} from '../controllers/scheduleController.ts';
import {
  compareAthletesHandler,
  getAthleteProfileOverviewHandler,
  getSquadOverviewHandler,
} from '../controllers/squadOverviewController.ts';
import {
  createClubInvitationHandler,
  createManagedClubHandler,
  createOnboardingClubHandler,
  deleteClubHandler,
  deleteClubLogoHandler,
  getMeHandler,
  grantMembershipHandler,
  listClubCategoriesHandler,
  listClubInvitationsHandler,
  listMembershipsHandler,
  listMyClubsHandler,
  logoutSessionHandler,
  patchMeHandler,
  resendClubInvitationHandler,
  revokeClubInvitationHandler,
  revokeMembershipHandler,
  syncSessionHandler,
  updateClubHandler,
  uploadClubLogoHandler,
} from '../controllers/usersController.ts';
import {
  authenticateFirebaseUser,
  requireAthleteAccess,
  requireClubScope,
  requireRoles,
} from '../middlewares/auth.ts';
import { redisRateLimiter } from '../middlewares/rateLimiter.ts';
import { validateRequest } from '../middlewares/validate.ts';
import { ValidationError } from '../utils/errors.ts';
import { MAX_IMAGE_FILE_BYTES } from '../utils/imageValidation.ts';
import {
  athleteChildIdParamSchema,
  athleteIdParamSchema,
  athletePhysicalAnalysisQuerySchema,
  athleteProfileOverviewQuerySchema,
  compareAthletesQuerySchema,
  createAnamnesisSchema,
  createAthleteSchema,
  createBioimpedanceSchema,
  createCareerSpellSchema,
  createClubSchema,
  createDocumentSchema,
  createFinishingEventSchema,
  createGrowthSchema,
  createGuardianSchema,
  createInjurySchema,
  createInvitationSchema,
  createLgpdConsentSchema,
  createMatchScoutSchema,
  createOnboardingClubSchema,
  createPhysicalSessionsBatchSchema,
  createScheduleEventSchema,
  createTrophySchema,
  grantMembershipSchema,
  importUploadBodySchema,
  listAthletesQuerySchema,
  listAuditLogsQuerySchema,
  listCareerQuerySchema,
  listGrowthQuerySchema,
  listImportsQuerySchema,
  listMatchesQuerySchema,
  matchEventParamSchema,
  paginationQuerySchema,
  physicalOverviewQuerySchema,
  recalculateAnalyticsBodySchema,
  revokeLgpdConsentSchema,
  scheduleOverviewQuerySchema,
  scoutMetricsQuerySchema,
  squadOverviewQuerySchema,
  updateAthleteSchema,
  updateBioimpedanceSchema,
  updateCareerSpellSchema,
  updateClubSchema,
  updateGrowthSchema,
  updateInjurySchema,
  updateMatchScoutSchema,
  updateProfileSchema,
  updateScheduleEventSchema,
  upsertPhysicalReferenceSchema,
  uuidParamSchema,
  verifyDocumentSchema,
} from '../validators/schemas.ts';

const ALLOWED_SPREADSHEET_MIMES = new Set([
  '',
  'text/csv',
  'text/x-csv',
  'application/csv',
  'application/x-csv',
  'application/excel',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'application/octet-stream',
]);

const uploadSpreadsheet = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    const validExt = lower.endsWith('.csv') || lower.endsWith('.xlsx');
    const validMime = !file.mimetype || ALLOWED_SPREADSHEET_MIMES.has(file.mimetype);
    if (!validExt || !validMime) {
      cb(new ValidationError('Envie apenas planilhas válidas nos formatos .csv ou .xlsx.'));
      return;
    }
    cb(null, true);
  },
});

const uploadPhysicalGps = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    const validExt = lower.endsWith('.fit') || lower.endsWith('.csv') || lower.endsWith('.xlsx');
    if (!validExt) {
      cb(new ValidationError('Envie apenas arquivos GPS nos formatos .fit, .csv ou .xlsx.'));
      return;
    }
    cb(null, true);
  },
});

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_FILE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    const validExt =
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.webp');
    const validMime = !file.mimetype || ALLOWED_IMAGE_MIMES.has(file.mimetype.toLowerCase());
    if (!validExt || !validMime) {
      cb(new ValidationError('Envie apenas imagens válidas nos formatos PNG, JPEG ou WebP.'));
      return;
    }
    cb(null, true);
  },
});

export const apiRouter = Router();

// Public readiness probe & UI status probe
apiRouter.get('/health', healthCheckHandler);
apiRouter.get('/status', statusCheckHandler);

// All authenticated endpoints below require Firebase ID Token + Redis Rate Limiter
apiRouter.use(authenticateFirebaseUser);
apiRouter.use(redisRateLimiter());

// --- Authenticated User Session, Profile & Clubs ---
apiRouter.post('/auth/session', syncSessionHandler);
apiRouter.post('/auth/logout', logoutSessionHandler);
apiRouter.get('/me', getMeHandler);
apiRouter.patch('/me', validateRequest({ body: updateProfileSchema }), patchMeHandler);
apiRouter.get('/clubs', listMyClubsHandler);
apiRouter.post(
  '/clubs',
  validateRequest({ body: createClubSchema }),
  createManagedClubHandler,
);
apiRouter.patch(
  '/clubs/:clubId',
  validateRequest({ params: uuidParamSchema('clubId'), body: updateClubSchema }),
  requireClubScope,
  requireRoles('diretor', 'coordenador_tecnico'),
  updateClubHandler,
);
apiRouter.delete(
  '/clubs/:clubId',
  validateRequest({ params: uuidParamSchema('clubId') }),
  requireClubScope,
  requireRoles('diretor', 'coordenador_tecnico'),
  deleteClubHandler,
);
apiRouter.post(
  '/onboarding/clubs',
  validateRequest({ body: createOnboardingClubSchema }),
  createOnboardingClubHandler,
);

apiRouter.get(
  '/clubs/:clubId/categories',
  validateRequest({ params: uuidParamSchema('clubId') }),
  requireClubScope,
  listClubCategoriesHandler,
);

apiRouter.post(
  '/clubs/:clubId/logo',
  validateRequest({ params: uuidParamSchema('clubId') }),
  requireClubScope,
  requireRoles('diretor', 'coordenador_tecnico'),
  uploadImage.single('file'),
  uploadClubLogoHandler,
);

apiRouter.delete(
  '/clubs/:clubId/logo',
  validateRequest({ params: uuidParamSchema('clubId') }),
  requireClubScope,
  requireRoles('diretor', 'coordenador_tecnico'),
  deleteClubLogoHandler,
);

apiRouter.get(
  '/clubs/:clubId/memberships',
  validateRequest({ params: uuidParamSchema('clubId') }),
  requireClubScope,
  requireRoles('coordenador_tecnico', 'diretor'),
  listMembershipsHandler,
);

apiRouter.post(
  '/clubs/:clubId/memberships',
  validateRequest({ params: uuidParamSchema('clubId'), body: grantMembershipSchema }),
  requireClubScope,
  requireRoles('coordenador_tecnico', 'diretor'),
  grantMembershipHandler,
);

apiRouter.delete(
  '/clubs/:clubId/memberships/:membershipId',
  validateRequest({
    params: uuidParamSchema('clubId').merge(uuidParamSchema('membershipId')),
  }),
  requireClubScope,
  requireRoles('coordenador_tecnico', 'diretor'),
  revokeMembershipHandler,
);

apiRouter.get(
  '/clubs/:clubId/invitations',
  validateRequest({ params: uuidParamSchema('clubId') }),
  requireClubScope,
  requireRoles('coordenador_tecnico', 'diretor'),
  listClubInvitationsHandler,
);

apiRouter.post(
  '/clubs/:clubId/invitations',
  validateRequest({ params: uuidParamSchema('clubId'), body: createInvitationSchema }),
  requireClubScope,
  requireRoles('coordenador_tecnico', 'diretor'),
  createClubInvitationHandler,
);

apiRouter.post(
  '/clubs/:clubId/invitations/:invitationId/resend',
  validateRequest({
    params: uuidParamSchema('clubId').merge(uuidParamSchema('invitationId')),
  }),
  requireClubScope,
  requireRoles('coordenador_tecnico', 'diretor'),
  resendClubInvitationHandler,
);

apiRouter.delete(
  '/clubs/:clubId/invitations/:invitationId',
  validateRequest({
    params: uuidParamSchema('clubId').merge(uuidParamSchema('invitationId')),
  }),
  requireClubScope,
  requireRoles('coordenador_tecnico', 'diretor'),
  revokeClubInvitationHandler,
);

// All domain routes below require active X-Club-Id context
apiRouter.use(requireClubScope);

// --- Squad Overview, Comparison & Athlete Profile ---
apiRouter.get(
  '/squad/overview',
  validateRequest({ query: squadOverviewQuerySchema }),
  getSquadOverviewHandler,
);

// --- Schedule, Events & Training Sessions ---
apiRouter.get(
  '/schedule/overview',
  validateRequest({ query: scheduleOverviewQuerySchema }),
  getScheduleOverviewHandler,
);

apiRouter.post(
  '/schedule/events',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ body: createScheduleEventSchema }),
  createScheduleEventHandler,
);

apiRouter.patch(
  '/schedule/events/:eventId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ params: uuidParamSchema('eventId'), body: updateScheduleEventSchema }),
  updateScheduleEventHandler,
);

apiRouter.delete(
  '/schedule/events/:eventId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ params: uuidParamSchema('eventId') }),
  deleteScheduleEventHandler,
);

// --- Physical Sports Science & GPS Telemetry (1Hz / 10Hz+) ---
apiRouter.get(
  '/physical/overview',
  validateRequest({ query: physicalOverviewQuerySchema }),
  getPhysicalOverviewHandler,
);

apiRouter.get('/physical/references', getPhysicalReferencesHandler);

apiRouter.put(
  '/physical/references',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ body: upsertPhysicalReferenceSchema }),
  upsertPhysicalReferenceHandler,
);

apiRouter.post(
  '/physical/parse-file',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  uploadPhysicalGps.single('file'),
  parsePhysicalFileHandler,
);

apiRouter.post(
  '/physical/sessions',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ body: createPhysicalSessionsBatchSchema }),
  createPhysicalSessionsHandler,
);

apiRouter.get(
  '/physical/athletes/:athleteId',
  validateRequest({ params: athleteIdParamSchema, query: athletePhysicalAnalysisQuerySchema }),
  requireAthleteAccess({ lgpdScope: 'scope_sport_analytics' }),
  getAthletePhysicalAnalysisHandler,
);

apiRouter.delete(
  '/physical/sessions/:sessionId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ params: uuidParamSchema('sessionId') }),
  deletePhysicalSessionHandler,
);

// --- Athletes, Guardians, LGPD & Documents ---
apiRouter.get(
  '/athletes',
  validateRequest({ query: listAthletesQuerySchema }),
  listAthletesHandler,
);

apiRouter.get(
  '/athletes/compare',
  validateRequest({ query: compareAthletesQuerySchema }),
  compareAthletesHandler,
);

apiRouter.post(
  '/athletes',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ body: createAthleteSchema }),
  createAthleteHandler,
);

apiRouter.get(
  '/athletes/:athleteId',
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  getAthleteHandler,
);

apiRouter.get(
  '/athletes/:athleteId/profile-overview',
  validateRequest({ params: athleteIdParamSchema, query: athleteProfileOverviewQuerySchema }),
  requireAthleteAccess(),
  getAthleteProfileOverviewHandler,
);

apiRouter.patch(
  '/athletes/:athleteId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: athleteIdParamSchema, body: updateAthleteSchema }),
  requireAthleteAccess(),
  updateAthleteHandler,
);

apiRouter.delete(
  '/athletes/:athleteId',
  requireRoles('diretor', 'coordenador_tecnico'),
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  deleteAthleteHandler,
);

apiRouter.post(
  '/athletes/:athleteId/photo',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  uploadImage.single('file'),
  uploadAthletePhotoHandler,
);

apiRouter.delete(
  '/athletes/:athleteId/photo',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  deleteAthletePhotoHandler,
);

apiRouter.get(
  '/athletes/:athleteId/guardians',
  requireRoles('coordenador_tecnico', 'diretor', 'medico_fisiologia', 'responsavel_legal'),
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  listGuardiansHandler,
);

apiRouter.post(
  '/athletes/:athleteId/guardians',
  requireRoles('coordenador_tecnico', 'diretor', 'responsavel_legal'),
  validateRequest({ params: athleteIdParamSchema, body: createGuardianSchema }),
  requireAthleteAccess(),
  createGuardianHandler,
);

apiRouter.get(
  '/athletes/:athleteId/lgpd-consents',
  requireRoles('coordenador_tecnico', 'diretor', 'medico_fisiologia', 'responsavel_legal'),
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  listLgpdConsentsHandler,
);

apiRouter.post(
  '/athletes/:athleteId/lgpd-consents',
  requireRoles('coordenador_tecnico', 'diretor', 'responsavel_legal'),
  validateRequest({ params: athleteIdParamSchema, body: createLgpdConsentSchema }),
  requireAthleteAccess(),
  createLgpdConsentHandler,
);

apiRouter.patch(
  '/athletes/:athleteId/lgpd-consents/:consentId/revoke',
  requireRoles('coordenador_tecnico', 'diretor', 'responsavel_legal'),
  validateRequest({
    params: athleteChildIdParamSchema('consentId'),
    body: revokeLgpdConsentSchema,
  }),
  requireAthleteAccess(),
  revokeLgpdConsentHandler,
);

apiRouter.get(
  '/athletes/:athleteId/documents',
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  listDocumentsHandler,
);

apiRouter.post(
  '/athletes/:athleteId/documents',
  requireRoles('coordenador_tecnico', 'diretor', 'medico_fisiologia', 'responsavel_legal'),
  validateRequest({ params: athleteIdParamSchema, body: createDocumentSchema }),
  requireAthleteAccess(),
  createDocumentHandler,
);

apiRouter.patch(
  '/athletes/:athleteId/documents/:documentId/verify',
  requireRoles('coordenador_tecnico', 'diretor'),
  validateRequest({
    params: athleteChildIdParamSchema('documentId'),
    body: verifyDocumentSchema,
  }),
  requireAthleteAccess(),
  verifyDocumentHandler,
);

// --- Career & Trophies ---
apiRouter.get(
  '/athletes/:athleteId/career',
  validateRequest({ params: athleteIdParamSchema, query: listCareerQuerySchema }),
  requireAthleteAccess(),
  listCareerHandler,
);

apiRouter.post(
  '/athletes/:athleteId/career',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: athleteIdParamSchema, body: createCareerSpellSchema }),
  requireAthleteAccess(),
  createCareerSpellHandler,
);

apiRouter.patch(
  '/athletes/:athleteId/career/:spellId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({
    params: athleteChildIdParamSchema('spellId'),
    body: updateCareerSpellSchema,
  }),
  requireAthleteAccess(),
  updateCareerSpellHandler,
);

apiRouter.delete(
  '/athletes/:athleteId/career/:spellId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: athleteChildIdParamSchema('spellId') }),
  requireAthleteAccess(),
  deleteCareerSpellHandler,
);

apiRouter.get(
  '/athletes/:athleteId/trophies',
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  listTrophiesHandler,
);

apiRouter.post(
  '/athletes/:athleteId/trophies',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: athleteIdParamSchema, body: createTrophySchema }),
  requireAthleteAccess(),
  createTrophyHandler,
);

apiRouter.delete(
  '/athletes/:athleteId/trophies/:trophyId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: athleteChildIdParamSchema('trophyId') }),
  requireAthleteAccess(),
  deleteTrophyHandler,
);

// --- Matches Scout, Metrics & Finishing Events ---
apiRouter.get(
  '/athletes/:athleteId/matches',
  validateRequest({ params: athleteIdParamSchema, query: listMatchesQuerySchema }),
  requireAthleteAccess({ lgpdScope: 'scope_sport_analytics' }),
  listAthleteMatchesHandler,
);

apiRouter.get(
  '/athletes/:athleteId/scout-metrics',
  validateRequest({ params: athleteIdParamSchema, query: scoutMetricsQuerySchema }),
  requireAthleteAccess({ lgpdScope: 'scope_sport_analytics' }),
  getAthleteScoutMetricsHandler,
);

apiRouter.post(
  '/athletes/:athleteId/matches',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: athleteIdParamSchema, body: createMatchScoutSchema }),
  requireAthleteAccess({ lgpdScope: 'scope_sport_analytics' }),
  createAthleteMatchHandler,
);

apiRouter.get(
  '/matches/:matchId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ params: uuidParamSchema('matchId') }),
  getMatchDetailHandler,
);

apiRouter.patch(
  '/matches/:matchId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: uuidParamSchema('matchId'), body: updateMatchScoutSchema }),
  updateMatchHandler,
);

apiRouter.delete(
  '/matches/:matchId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: uuidParamSchema('matchId') }),
  deleteMatchHandler,
);

apiRouter.post(
  '/matches/:matchId/finishing-events',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: uuidParamSchema('matchId'), body: createFinishingEventSchema }),
  createFinishingEventHandler,
);

apiRouter.delete(
  '/matches/:matchId/finishing-events/:eventId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ params: matchEventParamSchema }),
  deleteFinishingEventHandler,
);

// --- Growth, Escanometria MMII & Bone Age ---
apiRouter.get(
  '/athletes/:athleteId/growth',
  validateRequest({ params: athleteIdParamSchema, query: listGrowthQuerySchema }),
  requireAthleteAccess({ lgpdScope: 'scope_biometrics_growth' }),
  listGrowthHandler,
);

apiRouter.post(
  '/athletes/:athleteId/growth',
  requireRoles('coordenador_tecnico', 'diretor', 'medico_fisiologia', 'scout_analista'),
  validateRequest({ params: athleteIdParamSchema, body: createGrowthSchema }),
  requireAthleteAccess({ lgpdScope: 'scope_biometrics_growth' }),
  createGrowthHandler,
);

apiRouter.patch(
  '/athletes/:athleteId/growth/:assessmentId',
  requireRoles('coordenador_tecnico', 'diretor', 'medico_fisiologia', 'scout_analista'),
  validateRequest({
    params: athleteChildIdParamSchema('assessmentId'),
    body: updateGrowthSchema,
  }),
  requireAthleteAccess({ lgpdScope: 'scope_biometrics_growth' }),
  updateGrowthHandler,
);

apiRouter.delete(
  '/athletes/:athleteId/growth/:assessmentId',
  requireRoles('coordenador_tecnico', 'diretor', 'medico_fisiologia', 'scout_analista'),
  validateRequest({ params: athleteChildIdParamSchema('assessmentId') }),
  requireAthleteAccess({ lgpdScope: 'scope_biometrics_growth' }),
  deleteGrowthHandler,
);

// --- Non-Clinical Readiness Projection (Coaching Staff + Medical + Guardian) ---
apiRouter.get(
  '/athletes/:athleteId/readiness',
  validateRequest({ params: athleteIdParamSchema }),
  requireAthleteAccess(),
  getReadinessSummaryHandler,
);

// --- Segmental Bioimpedance (Strict Clinical Segregation + LGPD Art. 11) ---
apiRouter.get(
  '/athletes/:athleteId/bioimpedance',
  requireRoles('medico_fisiologia', 'responsavel_legal'),
  validateRequest({ params: athleteIdParamSchema, query: paginationQuerySchema }),
  requireAthleteAccess({ lgpdScope: 'scope_biometrics_growth', sensitiveHealth: true }),
  listBioimpedanceHandler,
);

apiRouter.post(
  '/athletes/:athleteId/bioimpedance',
  requireRoles('medico_fisiologia'),
  validateRequest({ params: athleteIdParamSchema, body: createBioimpedanceSchema }),
  requireAthleteAccess({ lgpdScope: 'scope_biometrics_growth', sensitiveHealth: true }),
  createBioimpedanceHandler,
);

apiRouter.patch(
  '/athletes/:athleteId/bioimpedance/:bioId',
  requireRoles('medico_fisiologia'),
  validateRequest({
    params: athleteChildIdParamSchema('bioId'),
    body: updateBioimpedanceSchema,
  }),
  requireAthleteAccess({ lgpdScope: 'scope_biometrics_growth', sensitiveHealth: true }),
  updateBioimpedanceHandler,
);

apiRouter.delete(
  '/athletes/:athleteId/bioimpedance/:bioId',
  requireRoles('medico_fisiologia'),
  validateRequest({ params: athleteChildIdParamSchema('bioId') }),
  requireAthleteAccess({ lgpdScope: 'scope_biometrics_growth', sensitiveHealth: true }),
  deleteBioimpedanceHandler,
);

// --- Anamnesis & Injuries (Strict Clinical Segregation + LGPD Art. 11) ---
apiRouter.get(
  '/athletes/:athleteId/anamnesis',
  requireRoles('medico_fisiologia', 'responsavel_legal'),
  validateRequest({ params: athleteIdParamSchema, query: paginationQuerySchema }),
  requireAthleteAccess({ lgpdScope: 'scope_medical_anamnesis', sensitiveHealth: true }),
  listAnamnesisHandler,
);

apiRouter.post(
  '/athletes/:athleteId/anamnesis',
  requireRoles('medico_fisiologia'),
  validateRequest({ params: athleteIdParamSchema, body: createAnamnesisSchema }),
  requireAthleteAccess({ lgpdScope: 'scope_medical_anamnesis', sensitiveHealth: true }),
  createAnamnesisHandler,
);

apiRouter.get(
  '/athletes/:athleteId/injuries',
  requireRoles('medico_fisiologia', 'responsavel_legal'),
  validateRequest({ params: athleteIdParamSchema, query: paginationQuerySchema }),
  requireAthleteAccess({ lgpdScope: 'scope_medical_anamnesis', sensitiveHealth: true }),
  listInjuriesHandler,
);

apiRouter.post(
  '/athletes/:athleteId/injuries',
  requireRoles('medico_fisiologia'),
  validateRequest({ params: athleteIdParamSchema, body: createInjurySchema }),
  requireAthleteAccess({ lgpdScope: 'scope_medical_anamnesis', sensitiveHealth: true }),
  createInjuryHandler,
);

apiRouter.patch(
  '/athletes/:athleteId/injuries/:injuryId',
  requireRoles('medico_fisiologia'),
  validateRequest({
    params: athleteChildIdParamSchema('injuryId'),
    body: updateInjurySchema,
  }),
  requireAthleteAccess({ lgpdScope: 'scope_medical_anamnesis', sensitiveHealth: true }),
  updateInjuryHandler,
);

// --- BullMQ Imports, KPI Recalculation & Audit Logs ---
apiRouter.post(
  '/imports',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  uploadSpreadsheet.single('file'),
  validateRequest({ body: importUploadBodySchema }),
  uploadImportHandler,
);

apiRouter.get(
  '/imports',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ query: listImportsQuerySchema }),
  listImportBatchesHandler,
);

apiRouter.get(
  '/imports/:batchId',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ params: uuidParamSchema('batchId') }),
  getImportBatchHandler,
);

apiRouter.get(
  '/imports/:batchId/errors',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista', 'medico_fisiologia'),
  validateRequest({ params: uuidParamSchema('batchId'), query: paginationQuerySchema }),
  getImportBatchErrorsHandler,
);

apiRouter.post(
  '/analytics/recalculate',
  requireRoles('coordenador_tecnico', 'diretor', 'scout_analista'),
  validateRequest({ body: recalculateAnalyticsBodySchema }),
  recalculateAnalyticsHandler,
);

apiRouter.get(
  '/audit-logs',
  requireRoles('diretor', 'coordenador_tecnico', 'medico_fisiologia'),
  validateRequest({ query: listAuditLogsQuerySchema }),
  listAuditLogsHandler,
);
