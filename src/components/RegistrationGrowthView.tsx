import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bone,
  Camera,
  CheckCircle2,
  Edit3,
  FileCheck2,
  FileSpreadsheet,
  Plus,
  Ruler,
  Shield,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import {
  DOCUMENT_TYPE_LABELS,
  FOOT_LABELS,
  formatCategoryOptionLabel,
  formatDatePtBr,
  formatDecimalPtBr,
  GROWTH_TYPE_LABELS,
  LGPD_STATUS_LABELS,
  PENDING_FIELD_LABELS,
  POSITION_LABELS,
  suggestCategoryIdForBirthDate,
  VERIFICATION_STATUS_LABELS,
} from '../lib/formatters';
import { prepareCompressedImageUpload } from '../lib/imageUpload';
import type {
  AthleteDocumentRecord,
  AthleteRecord,
  CategorySummary,
  DocumentType,
  DominantFoot,
  GrowthAssessmentRecord,
  GrowthGovernanceSummary,
  GrowthRecordType,
  GuardianRecord,
  LgpdConsentRecord,
  PaginatedResponse,
  RbacRole,
  TacticalPosition,
} from '../types/api';
import { ImportBatchModal } from './ImportBatchModal';
import { Modal } from './Modal';
import { AthleteAvatar } from './ScoutVisualPrimitives';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

const TACTICAL_COORDS: Record<TacticalPosition, { x: number; y: number }> = {
  GK: { x: 14, y: 50 },
  ZAG: { x: 28, y: 50 },
  LD: { x: 32, y: 82 },
  LE: { x: 32, y: 18 },
  ALA: { x: 46, y: 84 },
  VOL: { x: 42, y: 50 },
  MC: { x: 54, y: 50 },
  MEI: { x: 66, y: 50 },
  MD: { x: 58, y: 82 },
  ME: { x: 58, y: 18 },
  PD: { x: 76, y: 82 },
  PE: { x: 76, y: 18 },
  SA: { x: 76, y: 50 },
  CA: { x: 88, y: 50 },
};

const ALL_POSITIONS = Object.keys(POSITION_LABELS) as TacticalPosition[];

export function RegistrationGrowthView({
  athlete,
  categories,
  context,
  activeRoles,
  onAthleteUpdated,
}: {
  athlete: AthleteRecord;
  categories: CategorySummary[];
  context: ApiContextHeaders;
  activeRoles: RbacRole[];
  onAthleteUpdated: () => void;
}) {
  const canEditAthlete = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor', 'scout_analista'].includes(r),
  );
  const canEditGrowth = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor', 'medico_fisiologia', 'scout_analista'].includes(r),
  );
  const canReadGuardiansLgpd = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor', 'medico_fisiologia', 'responsavel_legal'].includes(r),
  );
  const canManageGuardiansLgpd = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor', 'responsavel_legal'].includes(r),
  );
  const canManageDocs = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor', 'medico_fisiologia', 'responsavel_legal'].includes(r),
  );
  const canVerifyDocs = activeRoles.some((r) => ['coordenador_tecnico', 'diretor'].includes(r));

  const [growthRecords, setGrowthRecords] = useState<GrowthAssessmentRecord[]>([]);
  const [governance, setGovernance] = useState<GrowthGovernanceSummary | null>(null);
  const [guardians, setGuardians] = useState<GuardianRecord[]>([]);
  const [consents, setConsents] = useState<LgpdConsentRecord[]>([]);
  const [documents, setDocuments] = useState<AthleteDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [modalError, setModalError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [confirmDeleteGrowthId, setConfirmDeleteGrowthId] = useState<string | null>(null);
  const [deletingGrowthId, setDeletingGrowthId] = useState<string | null>(null);

  // Modals
  const [editAthleteOpen, setEditAthleteOpen] = useState(false);
  const [growthModalOpen, setGrowthModalOpen] = useState(false);
  const [editingGrowth, setEditingGrowth] = useState<GrowthAssessmentRecord | null>(null);
  const [guardianModalOpen, setGuardianModalOpen] = useState(false);
  const [lgpdModalOpen, setLgpdModalOpen] = useState(false);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // Edit athlete state
  const [fullName, setFullName] = useState(athlete.fullName);
  const [shirtName, setShirtName] = useState(athlete.shirtName ?? '');
  const [jerseyNumber, setJerseyNumber] = useState(
    athlete.jerseyNumber != null ? String(athlete.jerseyNumber) : '',
  );
  const [primaryCategoryId, setPrimaryCategoryId] = useState(athlete.primaryCategoryId ?? '');
  const [dominantFoot, setDominantFoot] = useState<DominantFoot>(athlete.dominantFoot);
  const [primaryPosition, setPrimaryPosition] = useState<TacticalPosition>(athlete.primaryPosition);
  const [secondaryPosition, setSecondaryPosition] = useState<string>(
    athlete.secondaryPosition ?? '',
  );
  const [bondType, setBondType] = useState(athlete.bondType ?? '');
  const [contractEndDate, setContractEndDate] = useState(athlete.contractEndDate ?? '');

  // Growth form state (used for create and inline completion patch)
  const [gRecordType, setGRecordType] = useState<GrowthRecordType>('consolidado');
  const [gAssessedAt, setGAssessedAt] = useState('');
  const [gAgeYears, setGAgeYears] = useState('');
  const [gHeightCm, setGHeightCm] = useState('');
  const [gWeightKg, setGWeightKg] = useState('');
  const [gTannerStage, setGTannerStage] = useState('');
  const [gProfessional, setGProfessional] = useState('');
  const [gMidCm, setGMidCm] = useState('');
  const [gMieCm, setGMieCm] = useState('');
  const [gBoneMethod, setGBoneMethod] = useState('Greulich & Pyle');
  const [gBoneMin, setGBoneMin] = useState('');
  const [gBoneMax, setGBoneMax] = useState('');
  const [gNotes, setGNotes] = useState('');

  // Guardian form
  const [guardName, setGuardName] = useState('');
  const [guardRelation, setGuardRelation] = useState('Mãe');
  const [guardCpf, setGuardCpf] = useState('');
  const [guardEmail, setGuardEmail] = useState('');
  const [guardPhone, setGuardPhone] = useState('');

  // LGPD Consent form
  const [lgpdGuardianId, setLgpdGuardianId] = useState('');
  const [lgpdVersion, setLgpdVersion] = useState('v2.1-2026');
  const [lgpdSport, setLgpdSport] = useState(true);
  const [lgpdBio, setLgpdBio] = useState(true);
  const [lgpdMed, setLgpdMed] = useState(true);
  const [lgpdPhoto, setLgpdPhoto] = useState(false);

  // Document form
  const [docType, setDocType] = useState<DocumentType>('atestado_medico');
  const [docTitle, setDocTitle] = useState('');
  const [docStorageKey, setDocStorageKey] = useState('');
  const [docMimeType, setDocMimeType] = useState('application/pdf');
  const [docSizeBytes, setDocSizeBytes] = useState('256000');
  const [docChecksum, setDocChecksum] = useState('');

  useEffect(() => {
    setFullName(athlete.fullName);
    setShirtName(athlete.shirtName ?? '');
    setJerseyNumber(athlete.jerseyNumber != null ? String(athlete.jerseyNumber) : '');
    setPrimaryCategoryId(athlete.primaryCategoryId ?? '');
    setDominantFoot(athlete.dominantFoot);
    setPrimaryPosition(athlete.primaryPosition);
    setSecondaryPosition(athlete.secondaryPosition ?? '');
    setBondType(athlete.bondType ?? '');
    setContractEndDate(athlete.contractEndDate ?? '');
  }, [athlete]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    let firstError: unknown = null;

    const [growthSettled, docsSettled] = await Promise.allSettled([
      apiRequest<
        PaginatedResponse<GrowthAssessmentRecord> & { governance: GrowthGovernanceSummary }
      >(`/athletes/${athlete.id}/growth`, {
        context,
        query: { page: 1, limit: 50 },
      }),
      apiRequest<{ data: AthleteDocumentRecord[] }>(`/athletes/${athlete.id}/documents`, {
        context,
      }),
    ]);

    if (growthSettled.status === 'fulfilled') {
      setGrowthRecords(growthSettled.value.data);
      setGovernance(growthSettled.value.governance);
    } else {
      firstError = firstError ?? growthSettled.reason;
    }

    if (docsSettled.status === 'fulfilled') {
      setDocuments(docsSettled.value.data);
    } else {
      firstError = firstError ?? docsSettled.reason;
    }

    if (canReadGuardiansLgpd) {
      const [guardSettled, consentSettled] = await Promise.allSettled([
        apiRequest<{ data: GuardianRecord[] }>(`/athletes/${athlete.id}/guardians`, {
          context,
        }),
        apiRequest<{ data: LgpdConsentRecord[] }>(`/athletes/${athlete.id}/lgpd-consents`, {
          context,
        }),
      ]);

      if (guardSettled.status === 'fulfilled') {
        const list = guardSettled.value.data;
        setGuardians(list);
        if (list[0]) {
          setLgpdGuardianId((prev) => (prev && list.some((g) => g.id === prev) ? prev : list[0].id));
        }
      } else {
        firstError = firstError ?? guardSettled.reason;
      }

      if (consentSettled.status === 'fulfilled') {
        setConsents(consentSettled.value.data);
      } else {
        firstError = firstError ?? consentSettled.reason;
      }
    } else {
      setGuardians([]);
      setConsents([]);
    }

    if (firstError) {
      setError(firstError);
    }
    setLoading(false);
  }, [athlete.id, context, canReadGuardiansLgpd]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openNewGrowthModal() {
    setModalError(null);
    setConfirmDeleteGrowthId(null);
    setEditingGrowth(null);
    setGRecordType('consolidado');
    setGAssessedAt(new Date().toISOString().slice(0, 10));
    setGAgeYears(String(athlete.ageYears));
    setGHeightCm('');
    setGWeightKg('');
    setGTannerStage('');
    setGProfessional('');
    setGMidCm('');
    setGMieCm('');
    setGBoneMethod('Greulich & Pyle');
    setGBoneMin('');
    setGBoneMax('');
    setGNotes('');
    setGrowthModalOpen(true);
  }

  function openPatchGrowthModal(rec: GrowthAssessmentRecord) {
    setModalError(null);
    setConfirmDeleteGrowthId(null);
    setEditingGrowth(rec);
    setGRecordType(rec.recordType);
    setGAssessedAt(rec.assessedAt ?? '');
    setGAgeYears(rec.ageChronologicalYears != null ? String(rec.ageChronologicalYears) : '');
    setGHeightCm(rec.heightCm != null ? String(rec.heightCm) : '');
    setGWeightKg(rec.weightKg != null ? String(rec.weightKg) : '');
    setGTannerStage(rec.tannerStage != null ? String(rec.tannerStage) : '');
    setGProfessional(rec.responsibleProfessional ?? '');
    setGMidCm(rec.escanometriaMidCm != null ? String(rec.escanometriaMidCm) : '');
    setGMieCm(rec.escanometriaMieCm != null ? String(rec.escanometriaMieCm) : '');
    setGBoneMethod(rec.boneAgeMethod ?? 'Greulich & Pyle');
    setGBoneMin(rec.boneAgeMinYears != null ? String(rec.boneAgeMinYears) : '');
    setGBoneMax(rec.boneAgeMaxYears != null ? String(rec.boneAgeMaxYears) : '');
    setGNotes(rec.notes ?? '');
    setGrowthModalOpen(true);
  }

  async function handleToggleFollow() {
    try {
      await apiRequest(`/athletes/${athlete.id}`, {
        method: 'PATCH',
        context,
        body: { isFollowed: !athlete.isFollowed },
      });
      onAthleteUpdated();
    } catch (err) {
      setError(err);
    }
  }

  async function handleUploadAthletePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || photoUploading) return;
    setPhotoUploading(true);
    setModalError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file, { maxDimension: 320 });
      const fd = new FormData();
      fd.append('file', prepared.file);
      await apiRequest(`/athletes/${athlete.id}/photo`, {
        method: 'POST',
        context,
        formData: fd,
      });
      onAthleteUpdated();
    } catch (err) {
      setModalError(err);
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handleRemoveAthletePhoto() {
    if (photoUploading) return;
    setPhotoUploading(true);
    setModalError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/photo`, {
        method: 'DELETE',
        context,
      });
      onAthleteUpdated();
    } catch (err) {
      setModalError(err);
    } finally {
      setPhotoUploading(false);
    }
  }

  async function handleSaveAthlete(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}`, {
        method: 'PATCH',
        context,
        body: {
          fullName: fullName.trim(),
          shirtName: shirtName.trim() || null,
          jerseyNumber: jerseyNumber ? Number(jerseyNumber) : null,
          primaryCategoryId: primaryCategoryId || null,
          dominantFoot,
          primaryPosition,
          secondaryPosition: (secondaryPosition as TacticalPosition) || null,
          bondType: bondType.trim() || null,
          contractEndDate: contractEndDate || null,
        },
      });
      setEditAthleteOpen(false);
      onAthleteUpdated();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveGrowth(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      const payload = {
        recordType: gRecordType,
        assessedAt: gAssessedAt || null,
        ageChronologicalYears: gAgeYears ? Number(gAgeYears) : null,
        heightCm: gHeightCm ? Number(gHeightCm) : null,
        weightKg: gWeightKg ? Number(gWeightKg) : null,
        tannerStage: gTannerStage ? Number(gTannerStage) : null,
        responsibleProfessional: gProfessional.trim() || null,
        escanometriaMidCm: gMidCm ? Number(gMidCm) : null,
        escanometriaMieCm: gMieCm ? Number(gMieCm) : null,
        boneAgeMethod: gBoneMethod.trim() || null,
        boneAgeMinYears: gBoneMin ? Number(gBoneMin) : null,
        boneAgeMaxYears: gBoneMax ? Number(gBoneMax) : null,
        notes: gNotes.trim() || null,
      };

      if (editingGrowth) {
        await apiRequest(`/athletes/${athlete.id}/growth/${editingGrowth.id}`, {
          method: 'PATCH',
          context,
          body: payload,
        });
      } else {
        await apiRequest(`/athletes/${athlete.id}/growth`, {
          method: 'POST',
          context,
          body: payload,
        });
      }
      setGrowthModalOpen(false);
      await loadData();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteGrowth(assessmentId: string) {
    setDeletingGrowthId(assessmentId);
    setError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/growth/${assessmentId}`, {
        method: 'DELETE',
        context,
      });
      setConfirmDeleteGrowthId(null);
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setDeletingGrowthId(null);
    }
  }

  async function handleCreateGuardian(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      const res = await apiRequest<{ data: { id: string } }>(`/athletes/${athlete.id}/guardians`, {
        method: 'POST',
        context,
        body: {
          fullName: guardName.trim(),
          relationship: guardRelation.trim(),
          cpf: guardCpf.trim() || undefined,
          email: guardEmail.trim() ? guardEmail.trim().toLowerCase() : null,
          phone: guardPhone.trim() || null,
          isPrimaryLegalGuardian: true,
        },
      });
      setLgpdGuardianId(res.data.id);
      setGuardianModalOpen(false);
      setGuardName('');
      setGuardCpf('');
      setGuardEmail('');
      setGuardPhone('');
      await loadData();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateLgpdConsent(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/lgpd-consents`, {
        method: 'POST',
        context,
        body: {
          guardianId: lgpdGuardianId,
          status: 'ativo',
          consentVersion: lgpdVersion.trim(),
          scopeSportAnalytics: lgpdSport,
          scopeBiometricsGrowth: lgpdBio,
          scopeMedicalAnamnesis: lgpdMed,
          scopeMediaPhoto: lgpdPhoto,
        },
      });
      setLgpdModalOpen(false);
      await loadData();
      onAthleteUpdated();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevokeConsent(consentId: string) {
    try {
      await apiRequest(`/athletes/${athlete.id}/lgpd-consents/${consentId}/revoke`, {
        method: 'PATCH',
        context,
        body: { reason: 'Revogado via painel de governança do clube.' },
      });
      await loadData();
      onAthleteUpdated();
    } catch (err) {
      setError(err);
    }
  }

  async function handleCreateDocument(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/documents`, {
        method: 'POST',
        context,
        body: {
          documentType: docType,
          title: docTitle.trim(),
          storageKey: docStorageKey.trim(),
          mimeType: docMimeType.trim(),
          fileSizeBytes: Number(docSizeBytes) || 1024,
          checksumSha256: docChecksum.trim(),
        },
      });
      setDocModalOpen(false);
      setDocTitle('');
      setDocStorageKey('');
      setDocChecksum('');
      await loadData();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyDoc(docId: string, status: 'verificado' | 'rejeitado') {
    try {
      await apiRequest(`/athletes/${athlete.id}/documents/${docId}/verify`, {
        method: 'PATCH',
        context,
        body: { status },
      });
      await loadData();
    } catch (err) {
      setError(err);
    }
  }

  if (loading) return <LoadingCardGrid cards={6} />;

  const heightSeries = growthRecords
    .filter((r) => r.heightCm != null)
    .slice()
    .reverse();
  const latestEscanometria = growthRecords.find(
    (r) => r.escanometriaMidCm != null && r.escanometriaMieCm != null,
  );
  const latestBoneAge = growthRecords.find((r) => r.boneAgeAvgYears != null);
  const pendingRecords = growthRecords.filter((r) => r.pendingFields.length > 0);
  const totalPendencies =
    (governance?.pendingDateRecords ?? 0) +
    (governance?.pendingWeightRecords ?? 0) +
    (governance?.pendingTannerRecords ?? 0) +
    (governance?.pendingProfessionalRecords ?? 0);

  const minHeight = Math.max(100, Math.min(180, ...heightSeries.map((r) => r.heightCm ?? 150)) - 4);
  const maxHeight = Math.max(150, ...heightSeries.map((r) => r.heightCm ?? 150)) + 4;
  const heightSpan = Math.max(10, maxHeight - minHeight);

  const primaryPos = TACTICAL_COORDS[athlete.primaryPosition];
  const secondaryPos = athlete.secondaryPosition
    ? TACTICAL_COORDS[athlete.secondaryPosition]
    : null;

  return (
    <div className="space-y-4">
      {Boolean(error) && <ErrorAlertCard error={error} onRetry={() => void loadData()} />}

      {/* Ficha Cadastral do Atleta + Campo Tático */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-subtle pb-4">
            <div className="flex items-center gap-4">
              <AthleteAvatar
                photoStorageKey={athlete.photoStorageKey}
                fullName={athlete.fullName}
                jerseyNumber={athlete.jerseyNumber}
                size="md"
                borderClassName="border-header-dark"
                preferNumberFallback
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-on-card-surface">
                    {athlete.fullName}
                  </h2>
                  {athlete.isMinor && (
                    <span className="font-mono text-xs font-bold text-warning">· MENOR (ECA/LGPD)</span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-text-secondary tabular-nums">
                  Cód. {athlete.externalCode} · {athlete.primaryCategoryName || 'Sem categoria'} ·{' '}
                  {formatDecimalPtBr(athlete.ageYears, 1)} anos (Nasc.{' '}
                  {formatDatePtBr(athlete.birthDate)})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canEditAthlete && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleFollow()}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-3 py-1.5 text-xs font-bold ${
                      athlete.isFollowed
                        ? 'border-gold-accent bg-gold-soft text-on-gold-soft'
                        : 'border-border-strong bg-card-surface text-on-card-surface hover:bg-surface-subtle'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${athlete.isFollowed ? 'fill-current' : ''}`} />
                    {athlete.isFollowed ? 'Seguindo Atleta' : 'Seguir Atleta'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setEditAthleteOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-gold-accent" />
                    Editar Ficha
                  </button>
                </>
              )}
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="rounded border border-border-subtle p-3">
              <dt className="font-bold text-text-muted">Posição Principal</dt>
              <dd className="mt-1 font-bold text-on-card-surface">
                {POSITION_LABELS[athlete.primaryPosition]}
              </dd>
            </div>
            <div className="rounded border border-border-subtle p-3">
              <dt className="font-bold text-text-muted">Posição Secundária</dt>
              <dd className="mt-1 font-bold text-on-card-surface">
                {athlete.secondaryPosition ? POSITION_LABELS[athlete.secondaryPosition] : '—'}
              </dd>
            </div>
            <div className="rounded border border-border-subtle p-3">
              <dt className="font-bold text-text-muted">Pé Dominante</dt>
              <dd className="mt-1 font-bold text-on-card-surface">
                {FOOT_LABELS[athlete.dominantFoot]}
              </dd>
            </div>
            <div className="rounded border border-border-subtle p-3">
              <dt className="font-bold text-text-muted">Vínculo / Contrato</dt>
              <dd className="mt-1 font-bold text-on-card-surface tabular-nums">
                {athlete.bondType || '—'}
                {athlete.contractEndDate ? ` · até ${formatDatePtBr(athlete.contractEndDate)}` : ''}
              </dd>
            </div>
          </dl>
        </section>

        {/* Mini-campo Tático */}
        <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-4">
          <h3 className="font-display text-sm font-bold text-on-card-surface">
            Posicionamento Tático
          </h3>
          <p className="text-xs text-text-muted">
            Primária ({athlete.primaryPosition}) e secundária (
            {athlete.secondaryPosition || 'N/D'})
          </p>
          <div className="mt-3">
            <svg viewBox="0 0 260 150" className="w-full rounded border border-border-subtle bg-pitch-turf">
              <rect x="8" y="8" width="244" height="134" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
              <line x1="130" y1="8" x2="130" y2="142" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
              <circle cx="130" cy="75" r="22" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
              <rect x="8" y="38" width="38" height="74" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
              <rect x="214" y="38" width="38" height="74" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />

              {secondaryPos && (
                <g>
                  <circle
                    cx={(secondaryPos.x / 100) * 244 + 8}
                    cy={(secondaryPos.y / 100) * 134 + 8}
                    r="11"
                    fill="#1D4ED8"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={(secondaryPos.x / 100) * 244 + 8}
                    y={(secondaryPos.y / 100) * 134 + 12}
                    textAnchor="middle"
                    className="fill-white text-[8px] font-bold"
                  >
                    {athlete.secondaryPosition}
                  </text>
                </g>
              )}

              <g>
                <circle
                  cx={(primaryPos.x / 100) * 244 + 8}
                  cy={(primaryPos.y / 100) * 134 + 8}
                  r="13"
                  fill="#F2C811"
                  stroke="#111827"
                  strokeWidth="2"
                />
                <text
                  x={(primaryPos.x / 100) * 244 + 8}
                  y={(primaryPos.y / 100) * 134 + 12}
                  textAnchor="middle"
                  className="fill-header-dark text-[9px] font-bold"
                >
                  {athlete.primaryPosition}
                </text>
              </g>
            </svg>
          </div>
        </section>
      </div>

      {/* Alerta de Pendências de Crescimento */}
      {totalPendencies > 0 && (
        <div className="rounded-md border border-warning/40 bg-warning-bg p-4 text-on-warning-bg">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div>
                <h3 className="font-display text-sm font-bold">
                  Campos Pendentes na Governança de Crescimento ({pendingRecords.length} registro(s))
                </h3>
                <p className="mt-0.5 text-xs">
                  Data ausente: {governance?.pendingDateRecords ?? 0} · Peso pendente:{' '}
                  {governance?.pendingWeightRecords ?? 0} · Tanner pendente:{' '}
                  {governance?.pendingTannerRecords ?? 0} · Profissional pendente:{' '}
                  {governance?.pendingProfessionalRecords ?? 0}
                </p>
              </div>
            </div>
            {canEditGrowth && pendingRecords[0] && (
              <button
                type="button"
                onClick={() => openPatchGrowthModal(pendingRecords[0])}
                className="whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white"
              >
                Completar Registro Pendente
              </button>
            )}
          </div>
        </div>
      )}

      {/* Barra de Ações de Crescimento */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface px-4 py-3">
        <div>
          <h3 className="font-display text-sm font-bold text-on-card-surface">
            Crescimento, Antropometria, Escanometria MMII &amp; Idade Óssea
          </h3>
          <p className="text-xs text-text-muted">
            {governance?.totalGrowthRecords ?? 0} avaliação(ões) registradas para o atleta
          </p>
        </div>
        {canEditGrowth && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-success" />
              Importar Planilha
            </button>
            <button
              type="button"
              onClick={openNewGrowthModal}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
            >
              <Plus className="h-3.5 w-3.5 text-gold-accent" />
              Nova Medição / Exame
            </button>
          </div>
        )}
      </div>

      {/* 6 KPIs de Crescimento */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-md border border-border-subtle border-t-2 border-t-header-dark bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Altura Inicial
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {governance?.initialRecordedHeightCm != null
              ? `${formatDecimalPtBr(governance.initialRecordedHeightCm, 1)} cm`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-text-secondary">1ª medição</p>
        </div>

        <div className="rounded-md border border-border-subtle border-t-2 border-t-bi-blue bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Altura Máx. Atual
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-bi-blue">
            {governance?.maxRecordedHeightCm != null
              ? `${formatDecimalPtBr(governance.maxRecordedHeightCm, 1)} cm`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-text-secondary">Último registro válido</p>
        </div>

        <div className="rounded-md border border-border-subtle border-t-2 border-t-success bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Ganho Estatural
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-success">
            {governance?.heightGainCm != null
              ? `+${formatDecimalPtBr(governance.heightGainCm, 1)} cm`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-text-secondary">Acumulado</p>
        </div>

        <div className="rounded-md border border-border-subtle border-t-2 border-t-gold-accent bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Simetria MMII
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {latestEscanometria?.escanometriaDiffCm != null
              ? `${formatDecimalPtBr(latestEscanometria.escanometriaDiffCm, 2)} cm`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-text-secondary">Diferença MID − MIE</p>
        </div>

        <div className="rounded-md border border-border-subtle border-t-2 border-t-bi-blue bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Idade Óssea (G&amp;P)
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {latestBoneAge?.boneAgeAvgYears != null
              ? `${formatDecimalPtBr(latestBoneAge.boneAgeAvgYears, 1)} a`
              : '—'}
          </p>
          <p className="mt-1 text-xs text-text-secondary">
            {latestBoneAge
              ? `Cronol.: ${formatDecimalPtBr(latestBoneAge.ageChronologicalYears, 1)} a`
              : 'Sem laudo'}
          </p>
        </div>

        <div className="rounded-md border border-border-subtle border-t-2 border-t-warning bg-card-surface p-4">
          <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
            Pendências
          </span>
          <p
            className={`mt-1 font-display text-2xl font-bold tabular-nums ${
              totalPendencies > 0 ? 'text-warning' : 'text-success'
            }`}
          >
            {totalPendencies}
          </p>
          <p className="mt-1 text-xs text-text-secondary">Campos em aberto</p>
        </div>
      </div>

      {/* Gráficos de Crescimento, Escanometria & Idade Óssea */}
      {growthRecords.length === 0 ? (
        <EmptyStateCard
          title="Sem registros de crescimento ou maturação"
          description="Adicione uma avaliação antropométrica, escanometria MMII ou laudo de idade óssea, ou importe a planilha oficial."
          icon={<Ruler className="h-5 w-5" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Curva Estatural */}
          <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-6">
            <h3 className="font-display text-sm font-bold text-on-card-surface">
              Evolução Estatural (cm)
            </h3>
            <p className="text-xs text-text-muted">
              Pontos com data pendente são plotados mantendo a ordem de cadastro
            </p>
            {heightSeries.length < 2 ? (
              <div className="py-10 text-center text-xs text-text-muted">
                São necessárias ao menos 2 medições de estatura para exibir a curva evolutiva.
              </div>
            ) : (
              <svg viewBox="0 0 540 210" className="mt-3 h-52 w-full overflow-visible">
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = 18 + t * 155;
                  const val = maxHeight - t * heightSpan;
                  return (
                    <g key={t}>
                      <line
                        x1="44"
                        y1={y}
                        x2="520"
                        y2={y}
                        stroke="#E1E2E4"
                        strokeDasharray="3 3"
                      />
                      <text
                        x="38"
                        y={y + 4}
                        textAnchor="end"
                        className="fill-text-muted text-[10px] font-mono"
                      >
                        {val.toFixed(0)}
                      </text>
                    </g>
                  );
                })}
                <polyline
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="2.5"
                  points={heightSeries
                    .map((r, i) => {
                      const x = 58 + (i / Math.max(1, heightSeries.length - 1)) * (505 - 58);
                      const y = 18 + ((maxHeight - (r.heightCm ?? minHeight)) / heightSpan) * 155;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
                {heightSeries.map((r, i) => {
                  const x = 58 + (i / Math.max(1, heightSeries.length - 1)) * (505 - 58);
                  const y = 18 + ((maxHeight - (r.heightCm ?? minHeight)) / heightSpan) * 155;
                  return (
                    <g key={r.id}>
                      <circle
                        cx={x}
                        cy={y}
                        r="4.5"
                        fill={r.isDatePending ? '#D97706' : '#1D4ED8'}
                      />
                      <text
                        x={x}
                        y={y - 9}
                        textAnchor="middle"
                        className="fill-on-card-surface text-[10px] font-bold font-mono"
                      >
                        {r.heightCm?.toFixed(1)}
                      </text>
                      <text
                        x={x}
                        y="194"
                        textAnchor="middle"
                        className="fill-text-muted text-[9px] font-mono"
                      >
                        {r.assessedAt ? formatDatePtBr(r.assessedAt).slice(0, 5) : 'Pendente'}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </section>

          {/* Escanometria MMII + Idade Óssea */}
          <section className="space-y-4 lg:col-span-6">
            <div className="rounded-md border border-border-subtle bg-card-surface p-5">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 text-bi-blue" />
                <h3 className="font-display text-sm font-bold text-on-card-surface">
                  Escanometria de Membros Inferiores (MMII)
                </h3>
              </div>
              {!latestEscanometria ? (
                <p className="mt-3 text-xs text-text-muted">
                  Nenhum exame de escanometria MMII registrado ainda.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-3 text-center tabular-nums">
                  <div className="rounded border border-border-subtle bg-surface-subtle p-3">
                    <span className="text-xs text-text-muted">Membro Dir. (MID)</span>
                    <p className="mt-1 font-display text-lg font-bold">
                      {formatDecimalPtBr(latestEscanometria.escanometriaMidCm, 1)} cm
                    </p>
                  </div>
                  <div className="rounded border border-border-subtle bg-surface-subtle p-3">
                    <span className="text-xs text-text-muted">Membro Esq. (MIE)</span>
                    <p className="mt-1 font-display text-lg font-bold">
                      {formatDecimalPtBr(latestEscanometria.escanometriaMieCm, 1)} cm
                    </p>
                  </div>
                  <div className="rounded border border-border-subtle bg-surface-subtle p-3">
                    <span className="text-xs text-text-muted">Diferença Absoluta</span>
                    <p className="mt-1 font-display text-lg font-bold text-bi-blue">
                      {formatDecimalPtBr(latestEscanometria.escanometriaDiffCm, 2)} cm
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-md border border-border-subtle bg-card-surface p-5">
              <div className="flex items-center gap-2">
                <Bone className="h-4 w-4 text-warning" />
                <h3 className="font-display text-sm font-bold text-on-card-surface">
                  Idade Cronológica vs. Idade Óssea ({latestBoneAge?.boneAgeMethod || 'G&P'})
                </h3>
              </div>
              {!latestBoneAge ? (
                <p className="mt-3 text-xs text-text-muted">
                  Nenhum laudo radiológico de idade óssea cadastrado ainda.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-3 text-center tabular-nums">
                  <div className="rounded border border-border-subtle bg-surface-subtle p-3">
                    <span className="text-xs text-text-muted">Idade Cronológica</span>
                    <p className="mt-1 font-display text-lg font-bold">
                      {formatDecimalPtBr(latestBoneAge.ageChronologicalYears, 1)} anos
                    </p>
                  </div>
                  <div className="rounded border border-border-subtle bg-surface-subtle p-3">
                    <span className="text-xs text-text-muted">Faixa Óssea (Mín–Máx)</span>
                    <p className="mt-1 font-display text-lg font-bold">
                      {formatDecimalPtBr(latestBoneAge.boneAgeMinYears, 1)}–
                      {formatDecimalPtBr(latestBoneAge.boneAgeMaxYears, 1)} a
                    </p>
                  </div>
                  <div className="rounded border border-border-subtle bg-surface-subtle p-3">
                    <span className="text-xs text-text-muted">Média Óssea</span>
                    <p className="mt-1 font-display text-lg font-bold text-warning">
                      {formatDecimalPtBr(latestBoneAge.boneAgeAvgYears, 1)} anos
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Tabela Histórica de Crescimento */}
      {growthRecords.length > 0 && (
        <section className="rounded-md border border-border-subtle bg-card-surface p-5">
          <h3 className="mb-3 font-display text-sm font-bold text-on-card-surface">
            Registros de Crescimento &amp; Maturação
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-subtle bg-surface-subtle text-text-secondary">
                <tr>
                  <th className="px-3 py-2 font-bold">Data</th>
                  <th className="px-3 py-2 font-bold">Tipo</th>
                  <th className="px-3 py-2 text-right font-bold">Altura (cm)</th>
                  <th className="px-3 py-2 text-right font-bold">Peso (kg)</th>
                  <th className="px-3 py-2 text-right font-bold">Tanner</th>
                  <th className="px-3 py-2 text-right font-bold">MMII (MID/MIE)</th>
                  <th className="px-3 py-2 text-right font-bold">Idade Óssea</th>
                  <th className="px-3 py-2 font-bold">Pendências</th>
                  {canEditGrowth && <th className="px-3 py-2 text-right font-bold">Ação</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle tabular-nums">
                {growthRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-surface-subtle/50">
                    <td className="px-3 py-2 font-medium">
                      {rec.assessedAt ? (
                        formatDatePtBr(rec.assessedAt)
                      ) : (
                        <span className="font-bold text-warning">Data pendente</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-text-secondary">
                      {GROWTH_TYPE_LABELS[rec.recordType]}
                    </td>
                    <td className="px-3 py-2 text-right font-bold">
                      {rec.heightCm != null ? formatDecimalPtBr(rec.heightCm, 1) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {rec.weightKg != null ? formatDecimalPtBr(rec.weightKg, 1) : 'Pendente'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {rec.tannerStage != null ? `Estágio ${rec.tannerStage}` : 'Pendente'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {rec.escanometriaMidCm != null
                        ? `${formatDecimalPtBr(rec.escanometriaMidCm, 1)} / ${formatDecimalPtBr(rec.escanometriaMieCm, 1)}`
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {rec.boneAgeAvgYears != null
                        ? `${formatDecimalPtBr(rec.boneAgeAvgYears, 1)} a`
                        : '—'}
                    </td>
                    <td className="px-3 py-2">
                      {rec.pendingFields.length === 0 ? (
                        <span className="font-bold text-success">Completo</span>
                      ) : (
                        <span className="text-warning">
                          {rec.pendingFields.map((f) => PENDING_FIELD_LABELS[f]).join(', ')}
                        </span>
                      )}
                    </td>
                    {canEditGrowth && (
                      <td className="px-3 py-2 text-right">
                        {confirmDeleteGrowthId === rec.id ? (
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={deletingGrowthId === rec.id}
                              onClick={() => void handleDeleteGrowth(rec.id)}
                              className="font-bold text-danger hover:underline disabled:opacity-50"
                            >
                              {deletingGrowthId === rec.id ? 'Excluindo...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingGrowthId === rec.id}
                              onClick={() => setConfirmDeleteGrowthId(null)}
                              className="text-text-muted hover:text-on-card-surface"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openPatchGrowthModal(rec)}
                              className="font-bold text-bi-blue hover:underline"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteGrowthId(rec.id)}
                              aria-label="Excluir registro de crescimento"
                              title="Excluir registro"
                              className="rounded p-1 text-text-muted hover:bg-danger-bg hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Responsáveis Legais, Governança LGPD & Documentos */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-success" />
              <h3 className="font-display text-sm font-bold text-on-card-surface">
                Responsáveis Legais &amp; Consentimento LGPD
              </h3>
            </div>
            {canManageGuardiansLgpd && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setGuardianModalOpen(true);
                  }}
                  className="rounded border border-border-strong px-2.5 py-1 text-xs font-bold hover:bg-surface-subtle"
                >
                  + Responsável
                </button>
                {guardians.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setLgpdModalOpen(true);
                    }}
                    className="rounded bg-header-dark px-2.5 py-1 text-xs font-bold text-white"
                  >
                    + Termo LGPD
                  </button>
                )}
              </div>
            )}
          </div>

          {!canReadGuardiansLgpd ? (
            <p className="mt-4 text-xs text-text-muted">
              Visualização detalhada de responsáveis e CPF protegida para Coordenação, Diretoria, DM
              e Responsável Legal. Status atual LGPD:{' '}
              <strong>
                {athlete.latestLgpdStatus
                  ? LGPD_STATUS_LABELS[athlete.latestLgpdStatus]
                  : 'Não assinado'}
              </strong>
              .
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Responsáveis Vinculados ({guardians.length})
                </h4>
                {guardians.length === 0 ? (
                  <p className="mt-1 text-xs text-text-muted">Nenhum responsável cadastrado.</p>
                ) : (
                  <div className="mt-2 divide-y divide-border-subtle rounded border border-border-subtle">
                    {guardians.map((g) => (
                      <div key={g.id} className="px-3 py-2 text-xs">
                        <p className="font-bold text-on-card-surface">
                          {g.fullName} · {g.relationship}
                        </p>
                        <p className="text-text-secondary">
                          {g.hasCpfRegistered ? 'CPF criptografado (AES-256)' : 'CPF não informado'}
                          {g.phone ? ` · ${g.phone}` : ''}
                          {g.email ? ` · ${g.email}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                  Termos LGPD ({consents.length})
                </h4>
                {consents.length === 0 ? (
                  <p className="mt-1 text-xs text-warning">
                    Nenhum termo LGPD registrado ainda para este atleta. Os módulos continuam
                    liberados para operação do clube; recomenda-se vincular o responsável e
                    registrar o consentimento para conformidade LGPD.
                  </p>
                ) : (
                  <div className="mt-2 divide-y divide-border-subtle rounded border border-border-subtle">
                    {consents.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-on-card-surface">
                            Versão {c.consentVersion} ·{' '}
                            <span
                              className={
                                c.status === 'ativo' ? 'text-success' : 'text-danger'
                              }
                            >
                              {LGPD_STATUS_LABELS[c.status]}
                            </span>
                          </p>
                          <p className="text-text-secondary">
                            Responsável: {c.guardianName} · Escopos:{' '}
                            {[
                              c.scopeSportAnalytics && 'Scout',
                              c.scopeBiometricsGrowth && 'Crescimento/Bio',
                              c.scopeMedicalAnamnesis && 'Médico',
                              c.scopeMediaPhoto && 'Imagem',
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </p>
                        </div>
                        {canManageGuardiansLgpd && c.status === 'ativo' && (
                          <button
                            type="button"
                            onClick={() => void handleRevokeConsent(c.id)}
                            className="font-bold text-danger hover:underline"
                          >
                            Revogar
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Documentos Federativos e Laudos */}
        <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-bi-blue" />
              <h3 className="font-display text-sm font-bold text-on-card-surface">
                Documentos &amp; Laudos ({documents.length})
              </h3>
            </div>
            {canManageDocs && (
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setDocModalOpen(true);
                }}
                className="rounded border border-border-strong px-2.5 py-1 text-xs font-bold hover:bg-surface-subtle"
              >
                + Registrar Documento
              </button>
            )}
          </div>

          {documents.length === 0 ? (
            <p className="mt-4 text-xs text-text-muted">
              Nenhum documento ou laudo anexado para este atleta.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border-subtle rounded border border-border-subtle">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-on-card-surface">{doc.title}</p>
                    <p className="text-text-secondary">
                      {DOCUMENT_TYPE_LABELS[doc.documentType]} ·{' '}
                      <span
                        className={
                          doc.status === 'verificado'
                            ? 'font-bold text-success'
                            : doc.status === 'rejeitado'
                              ? 'font-bold text-danger'
                              : 'font-bold text-warning'
                        }
                      >
                        {VERIFICATION_STATUS_LABELS[doc.status]}
                      </span>
                    </p>
                  </div>

                  {canVerifyDocs && doc.status !== 'verificado' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleVerifyDoc(doc.id, 'verificado')}
                        className="inline-flex items-center gap-1 font-bold text-success hover:underline"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Validar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modal: Editar Ficha do Atleta */}
      <Modal
        open={editAthleteOpen}
        onClose={() => setEditAthleteOpen(false)}
        title="Editar Ficha Cadastral do Atleta"
        subtitle={`Código externo: ${athlete.externalCode}`}
      >
        <form onSubmit={handleSaveAthlete} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}

          <div className="flex flex-wrap items-center gap-4 rounded-md border border-border-subtle bg-surface-subtle p-3">
            <AthleteAvatar
              photoStorageKey={athlete.photoStorageKey}
              fullName={athlete.fullName}
              jerseyNumber={athlete.jerseyNumber}
              size="md"
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-on-card-surface">
                Foto de Perfil do Atleta
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle ${
                    photoUploading ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <Camera className="h-3.5 w-3.5 text-header-dark" />
                  {photoUploading
                    ? 'Enviando...'
                    : athlete.photoStorageKey
                      ? 'Alterar Foto'
                      : 'Enviar Foto'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={photoUploading}
                    onChange={handleUploadAthletePhoto}
                    className="hidden"
                  />
                </label>
                {athlete.photoStorageKey && (
                  <button
                    type="button"
                    disabled={photoUploading}
                    onClick={() => void handleRemoveAthletePhoto()}
                    className="inline-flex items-center gap-1 rounded border border-border-strong bg-card-surface px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-surface-subtle disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-text-secondary">Nome Completo</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Nome de Camisa</label>
              <input
                type="text"
                value={shirtName}
                onChange={(e) => setShirtName(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Número</label>
              <input
                type="number"
                min={1}
                max={99}
                value={jerseyNumber}
                onChange={(e) => setJerseyNumber(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold text-text-secondary">
                  Categoria (Sub-6 ao Profissional)
                </label>
                {categories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const suggested = suggestCategoryIdForBirthDate(athlete.birthDate, categories);
                      if (suggested) setPrimaryCategoryId(suggested);
                    }}
                    className="text-[11px] font-bold text-on-gold-soft underline hover:opacity-80"
                  >
                    Sugerir pela idade
                  </button>
                )}
              </div>
              <select
                value={primaryCategoryId}
                onChange={(e) => setPrimaryCategoryId(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="">Sem categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatCategoryOptionLabel(c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Pé Dominante</label>
              <select
                value={dominantFoot}
                onChange={(e) => setDominantFoot(e.target.value as DominantFoot)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="direito">Destro (Direito)</option>
                <option value="esquerdo">Canhoto (Esquerdo)</option>
                <option value="ambidestro">Ambidestro</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Posição Principal
              </label>
              <select
                value={primaryPosition}
                onChange={(e) => setPrimaryPosition(e.target.value as TacticalPosition)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                {ALL_POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {POSITION_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Posição Secundária
              </label>
              <select
                value={secondaryPosition}
                onChange={(e) => setSecondaryPosition(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="">Nenhuma</option>
                {ALL_POSITIONS.filter((p) => p !== primaryPosition).map((p) => (
                  <option key={p} value={p}>
                    {POSITION_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Tipo de Vínculo</label>
              <input
                type="text"
                value={bondType}
                onChange={(e) => setBondType(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Término Contrato
              </label>
              <input
                type="date"
                value={contractEndDate}
                onChange={(e) => setContractEndDate(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditAthleteOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
            >
              {submitting ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Criar / Completar Crescimento */}
      <Modal
        open={growthModalOpen}
        onClose={() => setGrowthModalOpen(false)}
        title={
          editingGrowth
            ? 'Editar / Completar Registro de Crescimento'
            : 'Nova Medição de Crescimento, Escanometria ou Idade Óssea'
        }
        subtitle={`Atleta: ${athlete.fullName}`}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveGrowth} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Tipo Registro</label>
              <select
                value={gRecordType}
                onChange={(e) => setGRecordType(e.target.value as GrowthRecordType)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              >
                {(Object.keys(GROWTH_TYPE_LABELS) as GrowthRecordType[]).map((k) => (
                  <option key={k} value={k}>
                    {GROWTH_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Data da Medição (pode ficar pendente)
              </label>
              <input
                type="date"
                value={gAssessedAt}
                onChange={(e) => setGAssessedAt(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Idade Cronológica (anos)
              </label>
              <input
                type="number"
                step="0.1"
                value={gAgeYears}
                onChange={(e) => setGAgeYears(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Estatura (cm)</label>
              <input
                type="number"
                step="0.1"
                value={gHeightCm}
                onChange={(e) => setGHeightCm(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Peso (kg)</label>
              <input
                type="number"
                step="0.1"
                value={gWeightKg}
                onChange={(e) => setGWeightKg(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Estágio Puberal (Tanner 1–5)
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={gTannerStage}
                onChange={(e) => setGTannerStage(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Escanometria MID (cm)
              </label>
              <input
                type="number"
                step="0.1"
                value={gMidCm}
                onChange={(e) => setGMidCm(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Escanometria MIE (cm)
              </label>
              <input
                type="number"
                step="0.1"
                value={gMieCm}
                onChange={(e) => setGMieCm(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Profissional Responsável
              </label>
              <input
                type="text"
                value={gProfessional}
                onChange={(e) => setGProfessional(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Método Idade Óssea
              </label>
              <input
                type="text"
                value={gBoneMethod}
                onChange={(e) => setGBoneMethod(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Idade Óssea Mín. (anos)
              </label>
              <input
                type="number"
                step="0.1"
                value={gBoneMin}
                onChange={(e) => setGBoneMin(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Idade Óssea Máx. (anos)
              </label>
              <input
                type="number"
                step="0.1"
                value={gBoneMax}
                onChange={(e) => setGBoneMax(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary">Observações</label>
            <textarea
              rows={2}
              value={gNotes}
              onChange={(e) => setGNotes(e.target.value)}
              className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGrowthModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
            >
              {submitting ? 'Salvando...' : 'Salvar Registro'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Novo Responsável Legal */}
      <Modal
        open={guardianModalOpen}
        onClose={() => setGuardianModalOpen(false)}
        title="Cadastrar Responsável Legal"
        subtitle="CPF é protegido via hash HMAC/SHA-256 e cifragem AES-256-GCM no servidor."
      >
        <form onSubmit={handleCreateGuardian} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Nome Completo *
              </label>
              <input
                type="text"
                required
                value={guardName}
                onChange={(e) => setGuardName(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Parentesco *</label>
              <input
                type="text"
                required
                value={guardRelation}
                onChange={(e) => setGuardRelation(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">CPF</label>
              <input
                type="text"
                value={guardCpf}
                onChange={(e) => setGuardCpf(e.target.value)}
                placeholder="000.000.000-00"
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Telefone</label>
              <input
                type="text"
                value={guardPhone}
                onChange={(e) => setGuardPhone(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-text-secondary">E-mail</label>
              <input
                type="email"
                value={guardEmail}
                onChange={(e) => setGuardEmail(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setGuardianModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
            >
              <UserCheck className="h-3.5 w-3.5 text-gold-accent" />
              Salvar Responsável
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Novo Termo LGPD */}
      <Modal
        open={lgpdModalOpen}
        onClose={() => setLgpdModalOpen(false)}
        title="Registrar Termo de Consentimento LGPD"
      >
        <form onSubmit={handleCreateLgpdConsent} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Responsável *</label>
              <select
                required
                value={lgpdGuardianId}
                onChange={(e) => setLgpdGuardianId(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                {guardians.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName} ({g.relationship})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Versão do Termo *
              </label>
              <input
                type="text"
                required
                value={lgpdVersion}
                onChange={(e) => setLgpdVersion(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 rounded border border-border-subtle bg-surface-subtle p-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={lgpdSport}
                onChange={(e) => setLgpdSport(e.target.checked)}
              />
              Escopo Scout &amp; Performance Esportiva
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={lgpdBio}
                onChange={(e) => setLgpdBio(e.target.checked)}
              />
              Escopo Crescimento, Maturação &amp; Bioimpedância
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={lgpdMed}
                onChange={(e) => setLgpdMed(e.target.checked)}
              />
              Escopo Anamnese Médica &amp; Controle de Lesões (LGPD Art. 11)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={lgpdPhoto}
                onChange={(e) => setLgpdPhoto(e.target.checked)}
              />
              Escopo Imagem / Foto de Perfil
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setLgpdModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
            >
              Ativar Termo LGPD
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Registrar Documento */}
      <Modal
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title="Registrar Metadados de Documento / Laudo"
      >
        <form onSubmit={handleCreateDocument} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Tipo</label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((k) => (
                  <option key={k} value={k}>
                    {DOCUMENT_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Título *</label>
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Chave Storage Privado *
              </label>
              <input
                type="text"
                required
                value={docStorageKey}
                onChange={(e) => setDocStorageKey(e.target.value)}
                placeholder="athletes/uuid/laudo.pdf"
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">MIME Type *</label>
              <input
                type="text"
                required
                value={docMimeType}
                onChange={(e) => setDocMimeType(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Tamanho (bytes) *
              </label>
              <input
                type="number"
                required
                value={docSizeBytes}
                onChange={(e) => setDocSizeBytes(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Checksum SHA-256 (64 hex) *
              </label>
              <input
                type="text"
                required
                pattern="[a-fA-F0-9]{64}"
                value={docChecksum}
                onChange={(e) => setDocChecksum(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDocModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
            >
              Salvar Documento
            </button>
          </div>
        </form>
      </Modal>

      <ImportBatchModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        context={context}
        defaultImportType="crescimento_biometria"
        onImportCompleted={() => void loadData()}
      />
    </div>
  );
}
