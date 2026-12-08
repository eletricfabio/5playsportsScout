import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  HeartPulse,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import {
  APTITUDE_LABELS,
  formatDatePtBr,
  formatDecimalPtBr,
  INJURY_STATUS_LABELS,
} from '../lib/formatters';
import type {
  AnamnesisRecord,
  AptitudeStatus,
  AthleteRecord,
  BioimpedanceRecord,
  InjuryDischargeStatus,
  InjuryRecord,
  PaginatedResponse,
  RbacRole,
  ReadinessProjection,
} from '../types/api';
import { Modal } from './Modal';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

export function ClinicalBioAnamnesisView({
  athlete,
  context,
  activeRoles,
  canManageAccess,
  onOpenAccessModal,
}: {
  athlete: AthleteRecord;
  context: ApiContextHeaders;
  activeRoles: RbacRole[];
  canManageAccess?: boolean;
  onOpenAccessModal?: () => void;
}) {
  const canReadClinical =
    activeRoles.includes('medico_fisiologia') || activeRoles.includes('responsavel_legal');
  const canWriteClinical = activeRoles.includes('medico_fisiologia');

  const [readiness, setReadiness] = useState<ReadinessProjection | null>(null);
  const [bioRecords, setBioRecords] = useState<BioimpedanceRecord[]>([]);
  const [anamnesisRecords, setAnamnesisRecords] = useState<AnamnesisRecord[]>([]);
  const [injuries, setInjuries] = useState<InjuryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [readinessError, setReadinessError] = useState<unknown>(null);
  const [clinicalError, setClinicalError] = useState<unknown>(null);
  const [modalError, setModalError] = useState<unknown>(null);

  const [bioModalOpen, setBioModalOpen] = useState(false);
  const [editingBio, setEditingBio] = useState<BioimpedanceRecord | null>(null);
  const [deletingBioId, setDeletingBioId] = useState<string | null>(null);
  const [anamnesisModalOpen, setAnamnesisModalOpen] = useState(false);
  const [injuryModalOpen, setInjuryModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Bioimpedance form state
  const [bioDate, setBioDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [equipmentName, setEquipmentName] = useState('InBody 770');
  const [fastingHours, setFastingHours] = useState('4');
  const [hydrationProtocol, setHydrationProtocol] = useState('Protocolo padrão pré-treino');
  const [weightKg, setWeightKg] = useState('');
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [skeletalMuscleMassKg, setSkeletalMuscleMassKg] = useState('');
  const [fatFreeMassKg, setFatFreeMassKg] = useState('');
  const [totalBodyWaterLiters, setTotalBodyWaterLiters] = useState('');
  const [totalBodyWaterPct, setTotalBodyWaterPct] = useState('');
  const [segmentalSymmetryPct, setSegmentalSymmetryPct] = useState('');
  const [bmrKcal, setBmrKcal] = useState('');
  const [midLeanKg, setMidLeanKg] = useState('');
  const [mieLeanKg, setMieLeanKg] = useState('');
  const [msdLeanKg, setMsdLeanKg] = useState('');
  const [mseLeanKg, setMseLeanKg] = useState('');
  const [troncoLeanKg, setTroncoLeanKg] = useState('');
  const [midFatPct, setMidFatPct] = useState('');
  const [mieFatPct, setMieFatPct] = useState('');
  const [msdFatPct, setMsdFatPct] = useState('');
  const [mseFatPct, setMseFatPct] = useState('');
  const [troncoFatPct, setTroncoFatPct] = useState('');
  const [bioNotes, setBioNotes] = useState('');

  // Anamnesis form state
  const [evaluatedAt, setEvaluatedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [aptitudeStatus, setAptitudeStatus] = useState<AptitudeStatus>('apto');
  const [aptitudeNotes, setAptitudeNotes] = useState('');
  const [cardiacCleared, setCardiacCleared] = useState(true);
  const [ecgEchoDate, setEcgEchoDate] = useState('');
  const [ecgEchoSummary, setEcgEchoSummary] = useState('');
  const [allergies, setAllergies] = useState('');
  const [priorSurgeries, setPriorSurgeries] = useState('');
  const [familyHistory, setFamilyHistory] = useState('');
  const [currentComplaints, setCurrentComplaints] = useState('');
  const [preventionPhysioPlan, setPreventionPhysioPlan] = useState('');
  const [avgSleepHours, setAvgSleepHours] = useState('');
  const [sleepQualityPct, setSleepQualityPct] = useState('');
  const [dailyHydrationLiters, setDailyHydrationLiters] = useState('');
  const [schoolTrainingRoutine, setSchoolTrainingRoutine] = useState('');
  const [recoveryProtocol, setRecoveryProtocol] = useState('');

  // Injury form state
  const [injuryDescription, setInjuryDescription] = useState('');
  const [anatomicalRegion, setAnatomicalRegion] = useState('');
  const [injuryDate, setInjuryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [daysOut, setDaysOut] = useState('0');
  const [dischargeStatus, setDischargeStatus] = useState<InjuryDischargeStatus>('em_tratamento');
  const [clinicalNotes, setClinicalNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setReadinessError(null);
    setClinicalError(null);
    try {
      const readinessRes = await apiRequest<{ data: ReadinessProjection }>(
        `/athletes/${athlete.id}/readiness`,
        { context },
      );
      setReadiness(readinessRes.data);
    } catch (err) {
      setReadinessError(err);
    }

    if (canReadClinical) {
      try {
        const [bioRes, anamRes, injRes] = await Promise.all([
          apiRequest<PaginatedResponse<BioimpedanceRecord>>(
            `/athletes/${athlete.id}/bioimpedance`,
            { context, query: { page: 1, limit: 24 } },
          ),
          apiRequest<PaginatedResponse<AnamnesisRecord>>(
            `/athletes/${athlete.id}/anamnesis`,
            { context, query: { page: 1, limit: 12 } },
          ),
          apiRequest<PaginatedResponse<InjuryRecord>>(
            `/athletes/${athlete.id}/injuries`,
            { context, query: { page: 1, limit: 24 } },
          ),
        ]);
        setBioRecords(bioRes.data);
        setAnamnesisRecords(anamRes.data);
        setInjuries(injRes.data);
      } catch (err) {
        setClinicalError(err);
      }
    } else {
      setBioRecords([]);
      setAnamnesisRecords([]);
      setInjuries([]);
    }
    setLoading(false);
  }, [athlete.id, context, canReadClinical]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openNewBioModal() {
    setModalError(null);
    setEditingBio(null);
    setBioDate(new Date().toISOString().slice(0, 16));
    setEquipmentName('InBody 770');
    setFastingHours('4');
    setHydrationProtocol('Protocolo padrão pré-treino');
    setWeightKg('');
    setBodyFatPct('');
    setSkeletalMuscleMassKg('');
    setFatFreeMassKg('');
    setTotalBodyWaterLiters('');
    setTotalBodyWaterPct('');
    setSegmentalSymmetryPct('');
    setBmrKcal('');
    setMidLeanKg('');
    setMieLeanKg('');
    setMsdLeanKg('');
    setMseLeanKg('');
    setTroncoLeanKg('');
    setMidFatPct('');
    setMieFatPct('');
    setMsdFatPct('');
    setMseFatPct('');
    setTroncoFatPct('');
    setBioNotes('');
    setBioModalOpen(true);
  }

  function openEditBioModal(bio: BioimpedanceRecord) {
    setModalError(null);
    setEditingBio(bio);
    setBioDate(bio.assessedAt ? bio.assessedAt.slice(0, 16) : new Date().toISOString().slice(0, 16));
    setEquipmentName(bio.equipmentName);
    setFastingHours(bio.fastingHours != null ? String(bio.fastingHours) : '');
    setHydrationProtocol(bio.hydrationProtocol ?? '');
    setWeightKg(String(bio.weightKg));
    setBodyFatPct(String(bio.bodyFatPct));
    setSkeletalMuscleMassKg(String(bio.skeletalMuscleMassKg));
    setFatFreeMassKg(bio.fatFreeMassKg != null ? String(bio.fatFreeMassKg) : '');
    setTotalBodyWaterLiters(bio.totalBodyWaterLiters != null ? String(bio.totalBodyWaterLiters) : '');
    setTotalBodyWaterPct(bio.totalBodyWaterPct != null ? String(bio.totalBodyWaterPct) : '');
    setSegmentalSymmetryPct(bio.segmentalSymmetryPct != null ? String(bio.segmentalSymmetryPct) : '');
    setBmrKcal(bio.basalMetabolicRateKcal != null ? String(bio.basalMetabolicRateKcal) : '');
    setMidLeanKg(bio.segmental ? String(bio.segmental.midLeanKg) : '');
    setMieLeanKg(bio.segmental ? String(bio.segmental.mieLeanKg) : '');
    setMsdLeanKg(bio.segmental ? String(bio.segmental.msdLeanKg) : '');
    setMseLeanKg(bio.segmental ? String(bio.segmental.mseLeanKg) : '');
    setTroncoLeanKg(bio.segmental ? String(bio.segmental.troncoLeanKg) : '');
    setMidFatPct(bio.segmental?.midFatPct != null ? String(bio.segmental.midFatPct) : '');
    setMieFatPct(bio.segmental?.mieFatPct != null ? String(bio.segmental.mieFatPct) : '');
    setMsdFatPct(bio.segmental?.msdFatPct != null ? String(bio.segmental.msdFatPct) : '');
    setMseFatPct(bio.segmental?.mseFatPct != null ? String(bio.segmental.mseFatPct) : '');
    setTroncoFatPct(bio.segmental?.troncoFatPct != null ? String(bio.segmental.troncoFatPct) : '');
    setBioNotes(bio.notes ?? '');
    setBioModalOpen(true);
  }

  async function handleSaveBioimpedance(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      const weightNum = Number(weightKg);
      const mmeNum = Number(skeletalMuscleMassKg);
      const ffmNum = fatFreeMassKg ? Number(fatFreeMassKg) : null;

      if (mmeNum > weightNum) {
        throw new Error('Massa muscular esquelética não pode exceder o peso corporal.');
      }
      if (ffmNum !== null && ffmNum > weightNum) {
        throw new Error('Massa livre de gordura não pode exceder o peso corporal.');
      }

      const isoDate = bioDate.length === 16 ? `${bioDate}:00Z` : new Date(bioDate).toISOString();
      const payload = {
        assessedAt: isoDate,
        equipmentName: equipmentName.trim(),
        fastingHours: fastingHours !== '' ? Number(fastingHours) : null,
        hydrationProtocol: hydrationProtocol.trim() || null,
        weightKg: weightNum,
        bodyFatPct: Number(bodyFatPct),
        skeletalMuscleMassKg: mmeNum,
        fatFreeMassKg: ffmNum,
        totalBodyWaterLiters: totalBodyWaterLiters !== '' ? Number(totalBodyWaterLiters) : null,
        totalBodyWaterPct: totalBodyWaterPct !== '' ? Number(totalBodyWaterPct) : null,
        segmentalSymmetryPct: segmentalSymmetryPct !== '' ? Number(segmentalSymmetryPct) : null,
        basalMetabolicRateKcal: bmrKcal !== '' ? Number(bmrKcal) : null,
        notes: bioNotes.trim() || null,
        segmental: {
          midLeanKg: Number(midLeanKg),
          mieLeanKg: Number(mieLeanKg),
          msdLeanKg: Number(msdLeanKg),
          mseLeanKg: Number(mseLeanKg),
          troncoLeanKg: Number(troncoLeanKg),
          midFatPct: midFatPct !== '' ? Number(midFatPct) : null,
          mieFatPct: mieFatPct !== '' ? Number(mieFatPct) : null,
          msdFatPct: msdFatPct !== '' ? Number(msdFatPct) : null,
          mseFatPct: mseFatPct !== '' ? Number(mseFatPct) : null,
          troncoFatPct: troncoFatPct !== '' ? Number(troncoFatPct) : null,
        },
      };

      if (editingBio) {
        await apiRequest(`/athletes/${athlete.id}/bioimpedance/${editingBio.id}`, {
          method: 'PATCH',
          context,
          body: payload,
        });
      } else {
        await apiRequest(`/athletes/${athlete.id}/bioimpedance`, {
          method: 'POST',
          context,
          body: payload,
        });
      }

      setBioModalOpen(false);
      setEditingBio(null);
      await loadData();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteBio(bioId: string) {
    setDeletingBioId(bioId);
    setClinicalError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/bioimpedance/${bioId}`, {
        method: 'DELETE',
        context,
      });
      await loadData();
    } catch (err) {
      setClinicalError(err);
    } finally {
      setDeletingBioId(null);
    }
  }

  async function handleCreateAnamnesis(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/anamnesis`, {
        method: 'POST',
        context,
        body: {
          evaluatedAt,
          aptitudeStatus,
          aptitudeNotes: aptitudeNotes.trim() || null,
          cardiacErgometricCleared: cardiacCleared,
          ecgEchoDate: ecgEchoDate || null,
          ecgEchoSummary: ecgEchoSummary.trim() || null,
          familyHistory: familyHistory.trim() || null,
          priorSurgeries: priorSurgeries.trim() || null,
          allergies: allergies.trim() || null,
          currentComplaints: currentComplaints.trim() || null,
          preventionPhysioPlan: preventionPhysioPlan.trim() || null,
          avgSleepHours: avgSleepHours ? Number(avgSleepHours) : null,
          sleepQualityPct: sleepQualityPct ? Number(sleepQualityPct) : null,
          schoolTrainingRoutine: schoolTrainingRoutine.trim() || null,
          dailyHydrationLiters: dailyHydrationLiters ? Number(dailyHydrationLiters) : null,
          recoveryProtocol: recoveryProtocol.trim() || null,
        },
      });
      setAnamnesisModalOpen(false);
      await loadData();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateInjury(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/injuries`, {
        method: 'POST',
        context,
        body: {
          injuryDescription: injuryDescription.trim(),
          anatomicalRegion: anatomicalRegion.trim() || null,
          injuryDate,
          daysOut: Number(daysOut) || 0,
          dischargeStatus,
          clinicalNotes: clinicalNotes.trim() || null,
        },
      });
      setInjuryModalOpen(false);
      setInjuryDescription('');
      setAnatomicalRegion('');
      setClinicalNotes('');
      await loadData();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInjuryDischarge(injury: InjuryRecord, nextStatus: InjuryDischargeStatus) {
    try {
      await apiRequest(`/athletes/${athlete.id}/injuries/${injury.id}`, {
        method: 'PATCH',
        context,
        body: {
          dischargeStatus: nextStatus,
          dischargeDate: nextStatus === 'alta' ? new Date().toISOString().slice(0, 10) : null,
        },
      });
      await loadData();
    } catch (err) {
      setClinicalError(err);
    }
  }

  if (loading) return <LoadingCardGrid cards={6} />;

  const latestBio = bioRecords[0] ?? null;
  const latestAnam = anamnesisRecords[0] ?? null;
  const chronologicalBio = [...bioRecords].reverse();

  // Chart scaling for weight & fat%
  const maxWeight = Math.max(80, ...chronologicalBio.map((b) => b.weightKg));
  const minWeight = Math.max(0, Math.min(40, ...chronologicalBio.map((b) => b.weightKg)) - 5);
  const weightRange = Math.max(10, maxWeight - minWeight);

  return (
    <div className="space-y-4">
      {Boolean(readinessError) && (
        <ErrorAlertCard error={readinessError} onRetry={() => void loadData()} />
      )}

      {/* Faixa Não-Clínica de Prontidão (visível para comissão técnica e DM) */}
      <section className="rounded-md border border-border-subtle bg-card-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded bg-header-dark text-gold-accent">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Projeção de Prontidão Esportiva
              </span>
              <h2 className="font-display text-base font-bold text-on-card-surface">
                {readiness?.aptitudeStatus
                  ? APTITUDE_LABELS[readiness.aptitudeStatus]
                  : 'Sem avaliação clínica registrada'}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs tabular-nums">
            <div>
              <span className="block text-text-muted">Liberação Cardiológica / ECG</span>
              <span
                className={`font-bold ${
                  readiness?.cardiacErgometricCleared === true
                    ? 'text-success'
                    : readiness?.cardiacErgometricCleared === false
                      ? 'text-danger'
                      : 'text-text-secondary'
                }`}
              >
                {readiness?.cardiacErgometricCleared === true
                  ? 'Liberado'
                  : readiness?.cardiacErgometricCleared === false
                    ? 'Pendente / Restrito'
                    : '—'}
              </span>
            </div>
            <div>
              <span className="block text-text-muted">Lesões em Aberto</span>
              <span
                className={`font-bold ${
                  (readiness?.activeInjuriesCount ?? 0) > 0 ? 'text-warning' : 'text-success'
                }`}
              >
                {readiness?.activeInjuriesCount ?? 0}
              </span>
            </div>
            <div>
              <span className="block text-text-muted">Última Avaliação</span>
              <span className="font-bold text-on-card-surface">
                {readiness?.evaluatedAt ? formatDatePtBr(readiness.evaluatedAt) : '—'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {!canReadClinical ? (
        <div className="rounded-md border border-warning/40 bg-warning-bg p-5 text-on-warning-bg">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div>
                <h3 className="font-display text-sm font-bold">
                  Prontuário Clínico e Bioimpedância Segregados (LGPD Art. 11)
                </h3>
                <p className="mt-1 text-sm">
                  Seu perfil atual neste clube não possui permissão médica (
                  <span className="font-mono">medico_fisiologia</span>) nem vínculo de responsável
                  legal (<span className="font-mono">responsavel_legal</span>). Por governança de
                  sigilo médico, apenas a projeção de aptidão esportiva acima é exibida.
                </p>
              </div>
            </div>
            {canManageAccess && onOpenAccessModal && (
              <button
                type="button"
                onClick={onOpenAccessModal}
                className="shrink-0 rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
              >
                Gerenciar Perfis de Acesso
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {Boolean(clinicalError) && (
            <ErrorAlertCard error={clinicalError} onRetry={() => void loadData()} />
          )}

          {/* Barra de ações clínicas */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-card-surface px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-text-secondary">
              <ShieldCheck className="h-4 w-4 text-success" />
              <span>
                Acesso clínico auditado (LGPD Art. 11) · {bioRecords.length} exames de
                bioimpedância · {anamnesisRecords.length} anamneses
              </span>
            </div>
            {canWriteClinical && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openNewBioModal}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
                >
                  <Plus className="h-3.5 w-3.5 text-gold-accent" />
                  Nova Bioimpedância
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setAnamnesisModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                >
                  <Stethoscope className="h-3.5 w-3.5 text-bi-blue" />
                  Registrar Anamnese
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setInjuryModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                >
                  <Activity className="h-3.5 w-3.5 text-warning" />
                  Registrar Lesão
                </button>
              </div>
            )}
          </div>

          {/* 6 KPIs de Bioimpedância */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-md border border-border-subtle border-t-2 border-t-header-dark bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Peso Atual
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {latestBio ? `${formatDecimalPtBr(latestBio.weightKg, 1)} kg` : '—'}
              </p>
              <p className="mt-1 text-xs text-text-secondary">
                {latestBio ? latestBio.equipmentName : 'Sem exame'}
              </p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-warning bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                % Gordura Corporal
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-warning">
                {latestBio ? `${formatDecimalPtBr(latestBio.bodyFatPct, 1)}%` : '—'}
              </p>
              <p className="mt-1 text-xs text-text-secondary">Composição total</p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-bi-blue bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Massa Muscular Esq.
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-bi-blue">
                {latestBio ? `${formatDecimalPtBr(latestBio.skeletalMuscleMassKg, 1)} kg` : '—'}
              </p>
              <p className="mt-1 text-xs text-text-secondary">MME sistêmica</p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-success bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Massa Livre Gord.
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-success">
                {latestBio?.fatFreeMassKg != null
                  ? `${formatDecimalPtBr(latestBio.fatFreeMassKg, 1)} kg`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-text-secondary">Massa magra total</p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-bi-blue bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Água Corporal
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {latestBio?.totalBodyWaterPct != null
                  ? `${formatDecimalPtBr(latestBio.totalBodyWaterPct, 1)}%`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-text-secondary tabular-nums">
                {latestBio?.totalBodyWaterLiters != null
                  ? `${formatDecimalPtBr(latestBio.totalBodyWaterLiters, 1)} L`
                  : 'Hidratação'}
              </p>
            </div>

            <div className="rounded-md border border-border-subtle border-t-2 border-t-gold-accent bg-card-surface p-4">
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Simetria Segmentar
              </span>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                {latestBio?.segmentalSymmetryPct != null
                  ? `${formatDecimalPtBr(latestBio.segmentalSymmetryPct, 1)}%`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-text-secondary">Equilíbrio MMII/MMSS</p>
            </div>
          </div>

          {/* Linha de Gráficos: Evolução Bioimpedância + Matriz Segmentar */}
          {bioRecords.length === 0 ? (
            <EmptyStateCard
              title="Nenhuma avaliação de bioimpedância registrada"
              description="Lance a primeira avaliação para acompanhar massa muscular esquelética, percentual de gordura e equilíbrio segmentar."
              icon={<Activity className="h-5 w-5" />}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Evolução Histórica */}
              <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-7">
                <div className="border-b border-border-subtle pb-3">
                  <h3 className="font-display text-sm font-bold text-on-card-surface">
                    Evolução Histórica — Peso Corporal (kg) vs. % Gordura
                  </h3>
                  <p className="text-xs text-text-muted">
                    Série cronológica das avaliações registradas no banco PostgreSQL
                  </p>
                </div>

                {chronologicalBio.length === 1 ? (
                  <div className="py-10 text-center text-xs text-text-muted">
                    Apenas 1 exame registrado ({formatDatePtBr(chronologicalBio[0].assessedAt)}).
                    Registre uma segunda avaliação para traçar a curva evolutiva.
                  </div>
                ) : (
                  <div className="mt-4">
                    <svg viewBox="0 0 600 220" className="h-52 w-full overflow-visible">
                      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                        const y = 20 + t * 160;
                        const labelVal = maxWeight - t * weightRange;
                        return (
                          <g key={t}>
                            <line
                              x1="44"
                              y1={y}
                              x2="580"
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
                              {labelVal.toFixed(0)}
                            </text>
                          </g>
                        );
                      })}
                      {/* Linha Peso */}
                      <polyline
                        fill="none"
                        stroke="#1D4ED8"
                        strokeWidth="2.5"
                        points={chronologicalBio
                          .map((b, i) => {
                            const x =
                              56 +
                              (i / Math.max(1, chronologicalBio.length - 1)) * (560 - 56);
                            const y = 20 + ((maxWeight - b.weightKg) / weightRange) * 160;
                            return `${x},${y}`;
                          })
                          .join(' ')}
                      />
                      {/* Linha MME */}
                      <polyline
                        fill="none"
                        stroke="#006D30"
                        strokeWidth="2"
                        strokeDasharray="5 3"
                        points={chronologicalBio
                          .map((b, i) => {
                            const x =
                              56 +
                              (i / Math.max(1, chronologicalBio.length - 1)) * (560 - 56);
                            const y =
                              20 +
                              ((maxWeight - b.skeletalMuscleMassKg) / weightRange) * 160;
                            return `${x},${y}`;
                          })
                          .join(' ')}
                      />
                      {chronologicalBio.map((b, i) => {
                        const x =
                          56 + (i / Math.max(1, chronologicalBio.length - 1)) * (560 - 56);
                        const yW = 20 + ((maxWeight - b.weightKg) / weightRange) * 160;
                        return (
                          <g key={b.id}>
                            <circle cx={x} cy={yW} r="4" fill="#1D4ED8" />
                            <text
                              x={x}
                              y="202"
                              textAnchor="middle"
                              className="fill-text-muted text-[10px] font-mono"
                            >
                              {formatDatePtBr(b.assessedAt).slice(0, 5)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                    <div className="mt-2 flex flex-wrap gap-5 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-bi-blue" />
                        Peso Corporal (kg)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-success" />
                        Massa Muscular Esquelética (kg)
                      </span>
                    </div>
                  </div>
                )}
              </section>

              {/* Matriz Segmentar do Último Exame */}
              <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-5">
                <div className="border-b border-border-subtle pb-3">
                  <h3 className="font-display text-sm font-bold text-on-card-surface">
                    Composição Segmentar (Último Exame)
                  </h3>
                  <p className="text-xs text-text-muted">
                    {latestBio
                      ? `${formatDatePtBr(latestBio.assessedAt)} · ${latestBio.equipmentName}`
                      : 'Sem dados'}
                  </p>
                </div>

                {latestBio?.segmental ? (
                  <div className="mt-4 space-y-3">
                    {[
                      {
                        label: 'Membro Inferior Direito (MID)',
                        lean: latestBio.segmental.midLeanKg,
                        fat: latestBio.segmental.midFatPct,
                      },
                      {
                        label: 'Membro Inferior Esquerdo (MIE)',
                        lean: latestBio.segmental.mieLeanKg,
                        fat: latestBio.segmental.mieFatPct,
                      },
                      {
                        label: 'Membro Superior Direito (MSD)',
                        lean: latestBio.segmental.msdLeanKg,
                        fat: latestBio.segmental.msdFatPct,
                      },
                      {
                        label: 'Membro Superior Esquerdo (MSE)',
                        lean: latestBio.segmental.mseLeanKg,
                        fat: latestBio.segmental.mseFatPct,
                      },
                      {
                        label: 'Tronco',
                        lean: latestBio.segmental.troncoLeanKg,
                        fat: latestBio.segmental.troncoFatPct,
                      },
                    ].map((seg) => {
                      const pctWidth = Math.min(100, Math.round((seg.lean / 30) * 100));
                      return (
                        <div key={seg.label}>
                          <div className="flex justify-between text-xs">
                            <span className="font-bold text-on-card-surface">{seg.label}</span>
                            <span className="font-mono tabular-nums text-text-secondary">
                              {formatDecimalPtBr(seg.lean, 2)} kg
                              {seg.fat != null ? ` · ${formatDecimalPtBr(seg.fat, 1)}% gord.` : ''}
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full rounded bg-surface-subtle">
                            <div
                              className="h-2 rounded bg-bi-blue"
                              style={{ width: `${pctWidth}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-text-muted">
                    Dados segmentares não informados neste registro.
                  </p>
                )}
              </section>
            </div>
          )}

          {/* Tabela de Exames de Bioimpedância */}
          {bioRecords.length > 0 && (
            <section className="rounded-md border border-border-subtle bg-card-surface p-5">
              <h3 className="mb-3 font-display text-sm font-bold text-on-card-surface">
                Histórico de Avaliações de Bioimpedância
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-subtle bg-surface-subtle text-text-secondary">
                    <tr>
                      <th className="px-3 py-2 font-bold">Data</th>
                      <th className="px-3 py-2 font-bold">Equipamento</th>
                      <th className="px-3 py-2 text-right font-bold">Peso (kg)</th>
                      <th className="px-3 py-2 text-right font-bold">% Gordura</th>
                      <th className="px-3 py-2 text-right font-bold">MME (kg)</th>
                      <th className="px-3 py-2 text-right font-bold">MID / MIE (kg)</th>
                      <th className="px-3 py-2 text-right font-bold">TMB (kcal)</th>
                      {canWriteClinical && <th className="px-3 py-2 text-right font-bold">Ação</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle tabular-nums">
                    {bioRecords.map((b) => (
                      <tr key={b.id} className="hover:bg-surface-subtle/50">
                        <td className="px-3 py-2 font-medium">{formatDatePtBr(b.assessedAt)}</td>
                        <td className="px-3 py-2 text-text-secondary">{b.equipmentName}</td>
                        <td className="px-3 py-2 text-right font-bold">
                          {formatDecimalPtBr(b.weightKg, 1)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {formatDecimalPtBr(b.bodyFatPct, 1)}%
                        </td>
                        <td className="px-3 py-2 text-right">
                          {formatDecimalPtBr(b.skeletalMuscleMassKg, 1)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {b.segmental
                            ? `${formatDecimalPtBr(b.segmental.midLeanKg, 1)} / ${formatDecimalPtBr(b.segmental.mieLeanKg, 1)}`
                            : '—'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {b.basalMetabolicRateKcal ?? '—'}
                        </td>
                        {canWriteClinical && (
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => openEditBioModal(b)}
                                aria-label="Editar avaliação"
                                title="Editar avaliação"
                                className="rounded p-1 text-text-muted hover:bg-surface-subtle hover:text-on-card-surface"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingBioId === b.id}
                                onClick={() => void handleDeleteBio(b.id)}
                                aria-label="Excluir avaliação"
                                title="Excluir avaliação"
                                className="rounded p-1 text-text-muted hover:bg-danger-bg hover:text-danger disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Anamnese Clínica & Histórico de Lesões */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-6">
              <div className="border-b border-border-subtle pb-3">
                <h3 className="font-display text-sm font-bold text-on-card-surface">
                  Prontuário de Anamnese &amp; Hábitos
                </h3>
                <p className="text-xs text-text-muted">
                  {latestAnam
                    ? `Última avaliação: ${formatDatePtBr(latestAnam.evaluatedAt)}`
                    : 'Sem ficha clínica registrada'}
                </p>
              </div>

              {!latestAnam ? (
                <div className="mt-4">
                  <EmptyStateCard
                    title="Nenhuma anamnese cadastrada"
                    description="Registre liberação cardiológica, alergias, sono, hidratação e plano preventivo."
                    icon={<Stethoscope className="h-5 w-5" />}
                  />
                </div>
              ) : (
                <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded border border-border-subtle p-3">
                    <dt className="font-bold text-text-muted">Aptidão Esportiva</dt>
                    <dd className="mt-1 font-bold text-on-card-surface">
                      {APTITUDE_LABELS[latestAnam.aptitudeStatus]}
                    </dd>
                    {latestAnam.aptitudeNotes && (
                      <p className="mt-1 text-text-secondary">{latestAnam.aptitudeNotes}</p>
                    )}
                  </div>
                  <div className="rounded border border-border-subtle p-3">
                    <dt className="font-bold text-text-muted">Cardiologia / ECG / Eco</dt>
                    <dd className="mt-1 font-bold text-on-card-surface">
                      {latestAnam.cardiacErgometricCleared ? 'Apto cardiológico' : 'Em pendência'}
                      {latestAnam.ecgEchoDate
                        ? ` · ${formatDatePtBr(latestAnam.ecgEchoDate)}`
                        : ''}
                    </dd>
                    {latestAnam.ecgEchoSummary && (
                      <p className="mt-1 text-text-secondary">{latestAnam.ecgEchoSummary}</p>
                    )}
                  </div>
                  <div className="rounded border border-border-subtle p-3">
                    <dt className="font-bold text-text-muted">Sono &amp; Hidratação</dt>
                    <dd className="mt-1 text-on-card-surface tabular-nums">
                      {latestAnam.avgSleepHours != null
                        ? `${formatDecimalPtBr(latestAnam.avgSleepHours, 1)} h/noite`
                        : '—'}
                      {latestAnam.sleepQualityPct != null
                        ? ` · Qualidade ${latestAnam.sleepQualityPct}%`
                        : ''}
                      {latestAnam.dailyHydrationLiters != null
                        ? ` · ${formatDecimalPtBr(latestAnam.dailyHydrationLiters, 1)} L/dia`
                        : ''}
                    </dd>
                  </div>
                  <div className="rounded border border-border-subtle p-3">
                    <dt className="font-bold text-text-muted">Alergias &amp; Cirurgias Prévias</dt>
                    <dd className="mt-1 text-on-card-surface">
                      {latestAnam.allergies || 'Sem alergias relatadas'} ·{' '}
                      {latestAnam.priorSurgeries || 'Sem cirurgias'}
                    </dd>
                  </div>
                  <div className="rounded border border-border-subtle p-3 sm:col-span-2">
                    <dt className="font-bold text-text-muted">
                      Queixas Atuais &amp; Plano Preventivo / Fisioterapia
                    </dt>
                    <dd className="mt-1 text-on-card-surface">
                      {latestAnam.currentComplaints || 'Sem queixas relatadas.'}
                    </dd>
                    {latestAnam.preventionPhysioPlan && (
                      <p className="mt-1 text-text-secondary">{latestAnam.preventionPhysioPlan}</p>
                    )}
                  </div>
                </dl>
              )}
            </section>

            {/* Histórico de Lesões */}
            <section className="rounded-md border border-border-subtle bg-card-surface p-5 lg:col-span-6">
              <div className="border-b border-border-subtle pb-3">
                <h3 className="font-display text-sm font-bold text-on-card-surface">
                  Controle de Lesões &amp; Transição Médica
                </h3>
                <p className="text-xs text-text-muted">
                  Acompanhamento de afastamentos, região anatômica e protocolo de alta
                </p>
              </div>

              {injuries.length === 0 ? (
                <div className="mt-4">
                  <EmptyStateCard
                    title="Sem ocorrências de lesão registradas"
                    description="Nenhum afastamento clínico cadastrado para este atleta."
                    icon={<Activity className="h-5 w-5" />}
                  />
                </div>
              ) : (
                <div className="mt-4 divide-y divide-border-subtle rounded border border-border-subtle">
                  {injuries.map((inj) => (
                    <div key={inj.id} className="p-3.5 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-on-card-surface">
                            {inj.injuryDescription}
                          </p>
                          <p className="mt-0.5 text-text-secondary tabular-nums">
                            {inj.anatomicalRegion || 'Região não especificada'} · Ocorrência:{' '}
                            {formatDatePtBr(inj.injuryDate)} · {inj.daysOut} dias fora
                          </p>
                        </div>

                        {canWriteClinical ? (
                          <select
                            value={inj.dischargeStatus}
                            onChange={(e) =>
                              void handleInjuryDischarge(
                                inj,
                                e.target.value as InjuryDischargeStatus,
                              )
                            }
                            className="rounded border border-border-strong bg-card-surface px-2 py-1 text-xs font-bold"
                          >
                            <option value="em_tratamento">Em Tratamento</option>
                            <option value="transicao">Em Transição</option>
                            <option value="alta">Alta Médica</option>
                          </select>
                        ) : (
                          <span className="font-bold text-on-card-surface">
                            {INJURY_STATUS_LABELS[inj.dischargeStatus]}
                          </span>
                        )}
                      </div>
                      {inj.clinicalNotes && (
                        <p className="mt-1.5 text-text-muted">{inj.clinicalNotes}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Modal: Nova / Editar Bioimpedância Segmentar */}
      <Modal
        open={bioModalOpen}
        onClose={() => {
          setBioModalOpen(false);
          setEditingBio(null);
          setModalError(null);
        }}
        title={
          editingBio
            ? 'Editar Avaliação de Bioimpedância Segmentar'
            : 'Registrar Avaliação de Bioimpedância Segmentar'
        }
        subtitle={`Atleta: ${athlete.fullName}`}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveBioimpedance} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Data/Hora</label>
              <input
                type="datetime-local"
                required
                value={bioDate}
                onChange={(e) => setBioDate(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Equipamento</label>
              <input
                type="text"
                required
                value={equipmentName}
                onChange={(e) => setEquipmentName(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Jejum (horas)</label>
              <input
                type="number"
                min={0}
                max={24}
                value={fastingHours}
                onChange={(e) => setFastingHours(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Peso (kg) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">% Gordura *</label>
              <input
                type="number"
                step="0.1"
                required
                value={bodyFatPct}
                onChange={(e) => setBodyFatPct(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Massa Muscular Esq. (kg) *
              </label>
              <input
                type="number"
                step="0.1"
                required
                value={skeletalMuscleMassKg}
                onChange={(e) => setSkeletalMuscleMassKg(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Massa Livre Gord. (kg)
              </label>
              <input
                type="number"
                step="0.1"
                value={fatFreeMassKg}
                onChange={(e) => setFatFreeMassKg(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Água Total (L)</label>
              <input
                type="number"
                step="0.1"
                value={totalBodyWaterLiters}
                onChange={(e) => setTotalBodyWaterLiters(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">% Água Corporal</label>
              <input
                type="number"
                step="0.1"
                value={totalBodyWaterPct}
                onChange={(e) => setTotalBodyWaterPct(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Simetria Segmentar (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={segmentalSymmetryPct}
                onChange={(e) => setSegmentalSymmetryPct(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">TMB (kcal)</label>
              <input
                type="number"
                value={bmrKcal}
                onChange={(e) => setBmrKcal(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Protocolo</label>
              <input
                type="text"
                value={hydrationProtocol}
                onChange={(e) => setHydrationProtocol(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="rounded border border-border-subtle bg-surface-subtle p-3">
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-secondary">
              Massa Magra &amp; Gordura Segmentar (Obrigatório para Músculo Magro)
            </h4>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div>
                <label className="block text-[11px] font-bold">MID Magra (kg)*</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={midLeanKg}
                  onChange={(e) => setMidLeanKg(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold">MIE Magra (kg)*</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={mieLeanKg}
                  onChange={(e) => setMieLeanKg(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold">MSD Magra (kg)*</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={msdLeanKg}
                  onChange={(e) => setMsdLeanKg(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold">MSE Magra (kg)*</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={mseLeanKg}
                  onChange={(e) => setMseLeanKg(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold">Tronco Magra (kg)*</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={troncoLeanKg}
                  onChange={(e) => setTroncoLeanKg(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted">MID % Gord.</label>
                <input
                  type="number"
                  step="0.1"
                  value={midFatPct}
                  onChange={(e) => setMidFatPct(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted">MIE % Gord.</label>
                <input
                  type="number"
                  step="0.1"
                  value={mieFatPct}
                  onChange={(e) => setMieFatPct(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted">MSD % Gord.</label>
                <input
                  type="number"
                  step="0.1"
                  value={msdFatPct}
                  onChange={(e) => setMsdFatPct(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted">MSE % Gord.</label>
                <input
                  type="number"
                  step="0.1"
                  value={mseFatPct}
                  onChange={(e) => setMseFatPct(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-text-muted">Tronco % Gord.</label>
                <input
                  type="number"
                  step="0.1"
                  value={troncoFatPct}
                  onChange={(e) => setTroncoFatPct(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-2 py-1 text-xs"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary">Observações Clínicas</label>
            <textarea
              rows={2}
              value={bioNotes}
              onChange={(e) => setBioNotes(e.target.value)}
              className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setBioModalOpen(false);
                setEditingBio(null);
                setModalError(null);
              }}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting
                ? 'Salvando...'
                : editingBio
                  ? 'Atualizar Bioimpedância'
                  : 'Salvar Bioimpedância'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Nova Anamnese */}
      <Modal
        open={anamnesisModalOpen}
        onClose={() => setAnamnesisModalOpen(false)}
        title="Registrar Anamnese &amp; Aptidão Clínica"
        subtitle={`Atleta: ${athlete.fullName}`}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreateAnamnesis} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Data Avaliação</label>
              <input
                type="date"
                required
                value={evaluatedAt}
                onChange={(e) => setEvaluatedAt(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Status Aptidão</label>
              <select
                value={aptitudeStatus}
                onChange={(e) => setAptitudeStatus(e.target.value as AptitudeStatus)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              >
                <option value="apto">Apto sem Restrições</option>
                <option value="restricao_parcial">Restrição Parcial</option>
                <option value="reabilitacao">Em Reabilitação</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Data ECG / Eco</label>
              <input
                type="date"
                value={ecgEchoDate}
                onChange={(e) => setEcgEchoDate(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={cardiacCleared}
              onChange={(e) => setCardiacCleared(e.target.checked)}
            />
            Liberação cardiológica / teste ergométrico aprovado
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Sono Médio (h)</label>
              <input
                type="number"
                step="0.5"
                value={avgSleepHours}
                onChange={(e) => setAvgSleepHours(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Qualidade Sono (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={sleepQualityPct}
                onChange={(e) => setSleepQualityPct(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Hidratação Diária (L)
              </label>
              <input
                type="number"
                step="0.1"
                value={dailyHydrationLiters}
                onChange={(e) => setDailyHydrationLiters(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Resumo ECG/Eco</label>
              <input
                type="text"
                value={ecgEchoSummary}
                onChange={(e) => setEcgEchoSummary(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Alergias</label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Cirurgias Prévias
              </label>
              <input
                type="text"
                value={priorSurgeries}
                onChange={(e) => setPriorSurgeries(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Histórico Familiar
              </label>
              <input
                type="text"
                value={familyHistory}
                onChange={(e) => setFamilyHistory(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Queixas Atuais</label>
              <input
                type="text"
                value={currentComplaints}
                onChange={(e) => setCurrentComplaints(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Rotina Escolar / Treinos
              </label>
              <input
                type="text"
                value={schoolTrainingRoutine}
                onChange={(e) => setSchoolTrainingRoutine(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary">
              Plano Preventivo / Fisioterapia &amp; Observações de Aptidão
            </label>
            <textarea
              rows={2}
              value={preventionPhysioPlan}
              onChange={(e) => setPreventionPhysioPlan(e.target.value)}
              className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">Notas de Aptidão</label>
              <input
                type="text"
                value={aptitudeNotes}
                onChange={(e) => setAptitudeNotes(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Protocolo de Recuperação
              </label>
              <input
                type="text"
                value={recoveryProtocol}
                onChange={(e) => setRecoveryProtocol(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-2.5 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAnamnesisModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? 'Salvando...' : 'Salvar Anamnese'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Nova Lesão */}
      <Modal
        open={injuryModalOpen}
        onClose={() => setInjuryModalOpen(false)}
        title="Registrar Ocorrência de Lesão"
        subtitle={`Atleta: ${athlete.fullName}`}
      >
        <form onSubmit={handleCreateInjury} className="space-y-4">
          {Boolean(modalError) && <ErrorAlertCard error={modalError} />}
          <div>
            <label className="block text-xs font-bold text-text-secondary">
              Descrição Clínica da Lesão *
            </label>
            <input
              type="text"
              required
              value={injuryDescription}
              onChange={(e) => setInjuryDescription(e.target.value)}
              placeholder="Ex.: Estiramento grau I posterior coxa direita"
              className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Região Anatômica
              </label>
              <input
                type="text"
                value={anatomicalRegion}
                onChange={(e) => setAnatomicalRegion(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Data Lesão</label>
              <input
                type="date"
                required
                value={injuryDate}
                onChange={(e) => setInjuryDate(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Previsão/Dias Fora
              </label>
              <input
                type="number"
                min={0}
                value={daysOut}
                onChange={(e) => setDaysOut(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Status Inicial</label>
              <select
                value={dischargeStatus}
                onChange={(e) => setDischargeStatus(e.target.value as InjuryDischargeStatus)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="em_tratamento">Em Tratamento</option>
                <option value="transicao">Em Transição</option>
                <option value="alta">Alta Médica</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-text-secondary">Notas Clínicas</label>
            <textarea
              rows={2}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setInjuryModalOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? 'Salvando...' : 'Salvar Lesão'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
