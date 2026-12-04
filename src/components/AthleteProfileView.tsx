import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Cake,
  Camera,
  Check,
  CheckCircle2,
  Footprints,
  GitCompareArrows,
  Globe,
  Ruler,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import {
  FOOT_LABELS,
  formatAgeYearsMonthsPtBr,
  formatDatePtBr,
  formatDecimalPtBr,
  LGPD_STATUS_LABELS,
  POSITION_LABELS,
} from '../lib/formatters';
import { prepareCompressedImageUpload } from '../lib/imageUpload';
import type {
  AthleteProfileOverviewResponse,
  AthleteRecord,
  RbacRole,
} from '../types/api';
import { Modal } from './Modal';
import {
  AptitudeStatusBadge,
  AthleteAvatar,
  HexagonRadarChart,
  TacticalMiniPitchSvg,
} from './ScoutVisualPrimitives';
import { ErrorAlertCard, LoadingCardGrid } from './StateFeedback';

export function AthleteProfileView({
  athlete,
  clubName,
  context,
  activeRoles,
  onAthleteUpdated,
  onNavigateTab,
  onCompareWithAthlete,
}: {
  athlete: AthleteRecord;
  clubName: string;
  context: ApiContextHeaders;
  activeRoles: RbacRole[];
  onAthleteUpdated: () => void;
  onNavigateTab: (tab: 'cadastro_crescimento' | 'hub_scout' | 'bio_anamnese') => void;
  onCompareWithAthlete: (athleteId: string) => void;
}) {
  const canEditAthlete = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor', 'scout_analista'].includes(r),
  );

  const [overview, setOverview] = useState<AthleteProfileOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [followSubmitting, setFollowSubmitting] = useState(false);
  const [photoSubmitting, setPhotoSubmitting] = useState(false);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);

  const loadProfileOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ data: AthleteProfileOverviewResponse }>(
        `/athletes/${athlete.id}/profile-overview`,
        { context },
      );
      setOverview(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [athlete.id, context]);

  useEffect(() => {
    void loadProfileOverview();
  }, [loadProfileOverview]);

  async function handleToggleFollow() {
    if (!canEditAthlete || followSubmitting) return;
    setFollowSubmitting(true);
    try {
      await apiRequest(`/athletes/${athlete.id}`, {
        method: 'PATCH',
        context,
        body: { isFollowed: !athlete.isFollowed },
      });
      await loadProfileOverview();
      onAthleteUpdated();
    } catch (err) {
      setError(err);
    } finally {
      setFollowSubmitting(false);
    }
  }

  async function handleUploadAthletePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEditAthlete || photoSubmitting) return;
    setPhotoSubmitting(true);
    setError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file, { maxDimension: 320 });
      const fd = new FormData();
      fd.append('file', prepared.file);
      await apiRequest(`/athletes/${athlete.id}/photo`, {
        method: 'POST',
        context,
        formData: fd,
      });
      await loadProfileOverview();
      onAthleteUpdated();
    } catch (err) {
      setError(err);
    } finally {
      setPhotoSubmitting(false);
    }
  }

  async function handleRemoveAthletePhoto() {
    if (!canEditAthlete || photoSubmitting) return;
    setPhotoSubmitting(true);
    setError(null);
    try {
      await apiRequest(`/athletes/${athlete.id}/photo`, {
        method: 'DELETE',
        context,
      });
      await loadProfileOverview();
      onAthleteUpdated();
    } catch (err) {
      setError(err);
    } finally {
      setPhotoSubmitting(false);
    }
  }

  if (loading && !overview) {
    return <LoadingCardGrid cards={6} />;
  }

  const profileAthlete = overview?.athlete ?? athlete;
  const govCard = overview?.governanceCard;
  const growth = overview?.growth;
  const govSummary = growth?.governance;
  const radar = overview?.radar;
  const readiness = overview?.readiness;

  const totalPendencies =
    (govSummary?.pendingDateRecords ?? 0) +
    (govSummary?.pendingWeightRecords ?? 0) +
    (govSummary?.pendingTannerRecords ?? 0) +
    (govSummary?.pendingProfessionalRecords ?? 0);

  const pendingFieldNames: string[] = [];
  if ((govSummary?.pendingDateRecords ?? 0) > 0) pendingFieldNames.push('Data da medição');
  if ((govSummary?.pendingWeightRecords ?? 0) > 0) pendingFieldNames.push('Peso');
  if ((govSummary?.pendingTannerRecords ?? 0) > 0) pendingFieldNames.push('Estágio puberal');
  if ((govSummary?.pendingProfessionalRecords ?? 0) > 0)
    pendingFieldNames.push('Profissional responsável');

  // Growth chart geometry from real PostgreSQL heightSeries
  const heightSeries = growth?.heightSeries ?? [];
  const heightValues = heightSeries.map((pt) => pt.heightCm);
  const minChartH =
    heightValues.length > 0 ? Math.floor(Math.min(...heightValues) / 5) * 5 - 5 : 135;
  const maxChartH =
    heightValues.length > 0 ? Math.ceil(Math.max(...heightValues) / 5) * 5 + 10 : 165;
  const chartSpanH = Math.max(15, maxChartH - minChartH);
  const yTicks = [0, 1, 2, 3].map((idx) =>
    Math.round(maxChartH - (chartSpanH * idx) / 3),
  );

  const plotStartX = 72;
  const plotMeasuredEndX = heightSeries.length > 1 ? 355 : 220;
  const chartPoints = heightSeries.map((pt, idx) => {
    const x =
      heightSeries.length === 1
        ? plotMeasuredEndX
        : plotStartX + ((plotMeasuredEndX - plotStartX) * idx) / (heightSeries.length - 1);
    const y = 125 - ((pt.heightCm - minChartH) / chartSpanH) * 105;
    return { ...pt, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const lastMeasuredPoint = chartPoints[chartPoints.length - 1] ?? null;
  const projectedPhvHeight =
    lastMeasuredPoint && heightSeries.length >= 2
      ? Math.min(maxChartH - 2, Number((lastMeasuredPoint.heightCm + 7.5).toFixed(1)))
      : null;
  const projectedPhvY =
    projectedPhvHeight !== null
      ? Number((125 - ((projectedPhvHeight - minChartH) / chartSpanH) * 105).toFixed(1))
      : null;

  const docsSummaryText =
    !govCard || govCard.documents.total === 0
      ? 'Nenhum arquivo'
      : govCard.documents.verified === govCard.documents.total
        ? 'Completa'
        : `${govCard.documents.verified}/${govCard.documents.total} verif.`;

  const lgpdStatus = govCard?.lgpd.status ?? profileAthlete.latestLgpdStatus;

  const barPalette = [
    'bg-gold-accent',
    'bg-gold-accent',
    'bg-header-dark',
    'bg-header-dark',
    'bg-text-secondary',
    'bg-text-muted',
  ];

  return (
    <div className="space-y-5">
      {Boolean(error) && (
        <ErrorAlertCard error={error} onRetry={() => void loadProfileOverview()} />
      )}

      {/* Top Row: Identidade & Vínculos + Mini-Campo Tático */}
      <section aria-label="Identidade e Vínculos">
        <article className="flex flex-col gap-5 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm sm:p-6">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-6 w-1.5 rounded-full bg-gold-accent" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-bold text-on-card-surface">
                  Identidade &amp; Vínculos
                </h2>
                <p className="text-xs text-text-muted">
                  Perfil federativo, dados biométricos básicos e mapa tático · Matrícula{' '}
                  <span className="font-mono font-semibold text-on-card-surface">
                    {profileAthlete.externalCode}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                role="status"
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  lgpdStatus === 'ativo'
                    ? 'bg-success text-white'
                    : 'bg-warning-bg text-on-warning-bg'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {lgpdStatus === 'ativo' ? 'LGPD Ativo' : 'LGPD Pendente'}
              </span>

              {readiness && <AptitudeStatusBadge status={readiness.aptitudeStatus} />}

              <button
                type="button"
                onClick={() => onCompareWithAthlete(profileAthlete.id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                Comparar
              </button>

              {canEditAthlete && (
                <button
                  type="button"
                  disabled={followSubmitting}
                  onClick={() => void handleToggleFollow()}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-bold transition ${
                    profileAthlete.isFollowed
                      ? 'bg-success text-white hover:opacity-90'
                      : 'bg-header-dark text-white hover:bg-gray-800'
                  }`}
                >
                  {profileAthlete.isFollowed ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Seguindo
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-3.5 w-3.5 text-gold-accent" />
                      Seguir atleta
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setSummaryModalOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-gold-accent px-3 py-1.5 text-xs font-bold text-on-gold-accent hover:opacity-90"
              >
                <BadgeCheck className="h-3.5 w-3.5" />
                Cadastro completo
              </button>
            </div>
          </header>

          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            {/* Left (8 cols): Identity + Quick KPI Strip */}
            <div className="flex flex-col justify-between gap-5 lg:col-span-8">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <div className="relative">
                    <AthleteAvatar
                      photoStorageKey={profileAthlete.photoStorageKey}
                      fullName={profileAthlete.fullName}
                      size="lg"
                      borderClassName="border-gold-accent"
                    />
                    {profileAthlete.jerseyNumber != null && (
                      <span className="absolute -bottom-2 -right-2 rounded-full border border-gold-accent bg-header-dark px-2 py-0.5 font-mono text-[11px] font-bold text-gold-accent tabular-nums">
                        #{String(profileAthlete.jerseyNumber).padStart(2, '0')}
                      </span>
                    )}
                  </div>
                  {canEditAthlete && (
                    <div className="mt-1 flex items-center gap-1">
                      <label
                        className={`inline-flex cursor-pointer items-center gap-1 rounded border border-border-strong bg-surface-subtle px-2 py-0.5 text-[10px] font-bold text-on-card-surface hover:bg-border-subtle ${
                          photoSubmitting ? 'pointer-events-none opacity-60' : ''
                        }`}
                      >
                        <Camera className="h-3 w-3" />
                        {photoSubmitting
                          ? 'Enviando...'
                          : profileAthlete.photoStorageKey
                            ? 'Alterar foto'
                            : 'Enviar foto'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={photoSubmitting}
                          onChange={handleUploadAthletePhoto}
                          className="hidden"
                        />
                      </label>
                      {profileAthlete.photoStorageKey && (
                        <button
                          type="button"
                          disabled={photoSubmitting}
                          onClick={() => void handleRemoveAthletePhoto()}
                          title="Remover foto do atleta"
                          className="inline-flex items-center rounded border border-border-strong bg-card-surface p-0.5 text-danger hover:bg-surface-subtle disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-2xl font-bold text-on-card-surface sm:text-3xl">
                      {profileAthlete.fullName}
                    </h3>
                    <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-[11px] font-bold text-on-gold-soft">
                      {POSITION_LABELS[profileAthlete.primaryPosition]}
                    </span>
                  </div>
                  <p className="text-sm text-text-secondary">
                    {clubName} · Categoria{' '}
                    <strong className="text-on-card-surface">
                      {profileAthlete.primaryCategoryName || 'Sem categoria'}
                    </strong>
                    {profileAthlete.shirtName ? ` · "${profileAthlete.shirtName}"` : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-text-muted">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Cake className="h-3.5 w-3.5" />
                      {formatDatePtBr(profileAthlete.birthDate)} (
                      {formatAgeYearsMonthsPtBr(profileAthlete.birthDate)})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5" />
                      {profileAthlete.nationality}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Footprints className="h-3.5 w-3.5" />
                      Pé: {FOOT_LABELS[profileAthlete.dominantFoot]}
                    </span>
                  </div>
                </div>
              </div>

              {/* 4 Quick KPI Strip Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="flex flex-col gap-0.5 rounded border border-border-subtle bg-surface-subtle p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                    Fim do Vínculo
                  </span>
                  <span className="text-sm font-bold text-on-surface-subtle tabular-nums">
                    {profileAthlete.contractEndDate
                      ? formatDatePtBr(profileAthlete.contractEndDate)
                      : 'Sem término'}
                  </span>
                  <span className="truncate text-[11px] text-text-muted">
                    {profileAthlete.bondType || 'Não informado'}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 rounded border border-border-subtle bg-surface-subtle p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                    Responsável Legal
                  </span>
                  <span className="truncate text-sm font-bold text-on-surface-subtle">
                    {govCard?.guardianRestricted
                      ? 'Acesso restrito'
                      : govCard?.primaryGuardian?.fullName || 'Não vinculado'}
                  </span>
                  <span className="truncate text-[11px] text-text-muted">
                    {govCard?.guardianRestricted
                      ? 'Visível à gestão / DM'
                      : govCard?.primaryGuardian?.relationship || 'ECA / Menores'}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 rounded border border-border-subtle bg-surface-subtle p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                    Documentação
                  </span>
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      govCard &&
                      govCard.documents.total > 0 &&
                      govCard.documents.verified === govCard.documents.total
                        ? 'text-success'
                        : 'text-on-surface-subtle'
                    }`}
                  >
                    {docsSummaryText}
                  </span>
                  <span className="truncate text-[11px] text-text-muted">
                    {govCard && govCard.documents.summaryLabels.length > 0
                      ? govCard.documents.summaryLabels.join(', ')
                      : 'Gerenciar no Cadastro'}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 rounded border border-border-subtle bg-surface-subtle p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                    Termo LGPD
                  </span>
                  <span className="text-sm font-bold text-on-surface-subtle">
                    {lgpdStatus ? LGPD_STATUS_LABELS[lgpdStatus] : 'Pendente'}
                  </span>
                  <span className="text-[11px] text-text-muted tabular-nums">
                    {govCard?.lgpd.validUntil
                      ? `Válido até ${formatDatePtBr(govCard.lgpd.validUntil)}`
                      : govCard?.lgpd.consentVersion || 'Sem termo vigente'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right (4 cols): Mini-Campo Tático */}
            <div className="flex flex-col justify-between gap-2 rounded-md border border-border-subtle bg-surface-subtle p-4 lg:col-span-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-on-surface-subtle">Mapa Tático</span>
                <div className="flex items-center gap-3 text-xs text-text-secondary">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full border border-header-dark bg-gold-accent" />
                    {profileAthlete.primaryPosition}
                  </span>
                  {profileAthlete.secondaryPosition && (
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full border border-header-dark bg-card-surface" />
                      {profileAthlete.secondaryPosition}
                    </span>
                  )}
                </div>
              </div>

              <TacticalMiniPitchSvg
                primaryPosition={profileAthlete.primaryPosition}
                secondaryPosition={profileAthlete.secondaryPosition}
              />

              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>
                  Principal:{' '}
                  <strong className="text-on-card-surface">
                    {POSITION_LABELS[profileAthlete.primaryPosition]}
                  </strong>
                </span>
                <span>
                  Secundária:{' '}
                  <strong className="text-on-card-surface">
                    {profileAthlete.secondaryPosition || '—'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Bottom Row: Crescimento & Maturação (7 cols) + Características do Jogador Radar (5 cols) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Left (7 cols): Crescimento, Maturação e Evolução */}
        <section
          aria-label="Crescimento, Maturação e Evolução"
          className="flex lg:col-span-7"
        >
          <article className="flex w-full flex-col justify-between gap-5 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm sm:p-6">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-1.5 rounded-full bg-gold-accent" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold text-on-card-surface">
                    Crescimento, Maturação e Evolução
                  </h3>
                  <p className="text-xs text-text-muted">
                    Antropometria longitudinal, escanometria MMII e idade óssea
                  </p>
                </div>
              </div>

              <span
                role="status"
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  totalPendencies > 0
                    ? 'bg-warning-bg text-on-warning-bg'
                    : 'bg-success-bg text-success'
                }`}
              >
                {totalPendencies > 0
                  ? `${totalPendencies} campo(s) pendente(s)`
                  : 'Prontuário em dia'}
              </span>
            </header>

            {/* 3 Height KPIs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-0.5 rounded border border-border-subtle bg-surface-subtle p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                  Altura Inicial
                </span>
                <span className="font-display text-2xl font-bold text-on-card-surface tabular-nums">
                  {govSummary?.initialRecordedHeightCm != null
                    ? `${formatDecimalPtBr(govSummary.initialRecordedHeightCm, 1)} cm`
                    : '—'}
                </span>
                <span className="text-xs text-text-muted tabular-nums">
                  {heightSeries[0]?.assessedAt
                    ? formatDatePtBr(heightSeries[0].assessedAt)
                    : 'Sem registro inicial'}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 rounded border border-border-subtle bg-surface-subtle p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                  Altura Atual
                </span>
                <span className="font-display text-2xl font-bold text-on-card-surface tabular-nums">
                  {growth?.latestHeightCm != null
                    ? `${formatDecimalPtBr(growth.latestHeightCm, 1)} cm`
                    : '—'}
                </span>
                <span
                  className={`text-xs font-bold tabular-nums ${
                    growth?.latestHeightCm != null && !growth.latestHeightDate
                      ? 'text-on-warning-bg'
                      : 'text-text-muted'
                  }`}
                >
                  {growth?.latestHeightCm == null
                    ? 'Não medida'
                    : growth.latestHeightDate
                      ? formatDatePtBr(growth.latestHeightDate)
                      : 'Data pendente'}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 rounded border border-gold-accent bg-gold-soft p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wide text-on-gold-soft">
                  Ganho Acumulado
                </span>
                <span className="font-display text-2xl font-bold text-on-gold-soft tabular-nums">
                  {govSummary?.heightGainCm != null
                    ? `${govSummary.heightGainCm > 0 ? '+' : ''}${formatDecimalPtBr(govSummary.heightGainCm, 1)} cm`
                    : '—'}
                </span>
                <span className="text-xs text-on-gold-soft tabular-nums">
                  {growth?.latestWeightKg != null
                    ? `Peso atual: ${formatDecimalPtBr(growth.latestWeightKg, 1)} kg`
                    : `${govSummary?.totalGrowthRecords ?? 0} registro(s)`}
                </span>
              </div>
            </div>

            {/* Escanometria MMII & Idade Óssea */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1 rounded border border-border-subtle p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                    Escanometria MMII
                  </span>
                  {growth?.latestEscanometria && (
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-success tabular-nums">
                      Δ {formatDecimalPtBr(growth.latestEscanometria.diffCm ?? 0, 1)} cm
                    </span>
                  )}
                </div>
                {growth?.latestEscanometria ? (
                  <>
                    <div className="flex items-baseline gap-2 pt-0.5 text-sm font-bold text-on-card-surface tabular-nums">
                      <span>MID {formatDecimalPtBr(growth.latestEscanometria.midCm, 1)} cm</span>
                      <span className="text-xs font-normal text-text-muted">vs</span>
                      <span>MIE {formatDecimalPtBr(growth.latestEscanometria.mieCm, 1)} cm</span>
                    </div>
                    <span className="text-xs text-text-muted">
                      {(growth.latestEscanometria.diffCm ?? 0) <= 0.5
                        ? 'Simetria de membros inferiores preservada'
                        : 'Acompanhamento de assimetria MMII indicado'}
                    </span>
                  </>
                ) : (
                  <p className="pt-1 text-xs text-text-muted">
                    Nenhuma escanometria registrada no prontuário.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1 rounded border border-border-subtle p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-text-muted">
                    Idade Óssea ({growth?.latestBoneAge?.method || 'G&P'})
                  </span>
                  {growth?.latestBoneAge?.assessedAt && (
                    <span className="rounded-full bg-gold-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-on-gold-soft tabular-nums">
                      {formatDatePtBr(growth.latestBoneAge.assessedAt)}
                    </span>
                  )}
                </div>
                {growth?.latestBoneAge ? (
                  <>
                    <div className="flex flex-wrap items-baseline gap-2 pt-0.5 text-sm font-bold text-on-card-surface tabular-nums">
                      <span>
                        {growth.latestBoneAge.minYears != null &&
                        growth.latestBoneAge.maxYears != null
                          ? `${formatDecimalPtBr(growth.latestBoneAge.minYears, 1)}–${formatDecimalPtBr(growth.latestBoneAge.maxYears, 1)} anos`
                          : `${formatDecimalPtBr(growth.latestBoneAge.avgYears, 1)} anos`}
                      </span>
                      <span className="text-xs font-normal text-text-muted">
                        vs {formatDecimalPtBr(profileAthlete.ageYears, 1)} anos cronológicos
                      </span>
                    </div>
                    <span className="text-xs text-text-muted tabular-nums">
                      {growth.latestBoneAge.avgYears != null
                        ? `Diferença biológica: ${
                            growth.latestBoneAge.avgYears - profileAthlete.ageYears >= 0
                              ? '+'
                              : ''
                          }${formatDecimalPtBr(
                            growth.latestBoneAge.avgYears - profileAthlete.ageYears,
                            1,
                          )} ano(s)`
                        : 'Laudo ósseo registrado'}
                    </span>
                  </>
                ) : (
                  <p className="pt-1 text-xs text-text-muted">
                    Nenhum laudo de idade óssea registrado.
                  </p>
                )}
              </div>
            </div>

            {/* Curva de Crescimento & Marcos de Estirão (PHV) */}
            <div className="flex flex-col gap-2 rounded border border-border-subtle bg-surface-subtle p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-on-surface-subtle">
                  Curva de Crescimento &amp; Marcos de Estirão (PHV)
                </span>
                <div className="flex items-center gap-3 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-header-dark" />
                    Medido ({heightSeries.length})
                  </span>
                  {projectedPhvHeight !== null && (
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-gold-accent" />
                      Projeção Pico
                    </span>
                  )}
                </div>
              </div>

              {chartPoints.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                  <Ruler className="h-5 w-5 text-text-muted" />
                  <p className="text-xs text-text-muted">
                    Nenhuma medição de altura registrada ainda para plotar a curva de estirão.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('cadastro_crescimento')}
                    className="inline-flex items-center gap-1 rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Registrar medição em Cadastro &amp; Crescimento
                  </button>
                </div>
              ) : (
                <svg
                  viewBox="0 0 560 155"
                  className="h-auto w-full"
                  role="img"
                  aria-label={`Curva de crescimento com ${chartPoints.length} medições`}
                >
                  <line x1="48" y1="20" x2="536" y2="20" stroke="#E1E2E4" strokeDasharray="3 3" />
                  <line x1="48" y1="55" x2="536" y2="55" stroke="#E1E2E4" strokeDasharray="3 3" />
                  <line x1="48" y1="90" x2="536" y2="90" stroke="#E1E2E4" strokeDasharray="3 3" />
                  <line x1="48" y1="125" x2="536" y2="125" stroke="#C5C6C8" />

                  {[24, 59, 94, 129].map((yPos, idx) => (
                    <text
                      key={yPos}
                      x="40"
                      y={yPos}
                      textAnchor="end"
                      fill="#5C5F60"
                      fontFamily="Source Code Pro, monospace"
                      fontSize="10"
                    >
                      {yTicks[idx]}
                    </text>
                  ))}

                  {projectedPhvY !== null && lastMeasuredPoint && (
                    <>
                      <rect
                        x="405"
                        y="14"
                        width="96"
                        height="111"
                        rx="4"
                        fill="#FFF0C7"
                        opacity="0.6"
                      />
                      <text
                        x="453"
                        y="28"
                        textAnchor="middle"
                        fill="#3B2F00"
                        fontFamily="Lato, sans-serif"
                        fontSize="9"
                        fontWeight="700"
                      >
                        ZONA PICO (PHV)
                      </text>
                      <polyline
                        points={`${lastMeasuredPoint.x},${lastMeasuredPoint.y} 453,${projectedPhvY}`}
                        fill="none"
                        stroke="#F2C811"
                        strokeWidth="2.5"
                        strokeDasharray="5 4"
                        strokeLinecap="round"
                      />
                      <circle
                        cx={453}
                        cy={projectedPhvY}
                        r="4.5"
                        fill="#F2C811"
                        stroke="#111827"
                        strokeWidth="1.5"
                      />
                      <text
                        x={453}
                        y={Math.min(118, projectedPhvY + 14)}
                        textAnchor="middle"
                        fill="#3B2F00"
                        fontFamily="Lato, sans-serif"
                        fontSize="9"
                        fontWeight="700"
                      >
                        ~{formatDecimalPtBr(projectedPhvHeight, 1)} cm
                      </text>
                      <text
                        x={453}
                        y="142"
                        textAnchor="middle"
                        fill="#5C5F60"
                        fontFamily="Lato, sans-serif"
                        fontSize="10"
                      >
                        Estirão
                      </text>
                    </>
                  )}

                  {chartPoints.length >= 2 && (
                    <>
                      <polygon
                        points={`${chartPoints[0].x},125 ${chartPoints
                          .map((p) => `${p.x},${p.y}`)
                          .join(' ')} ${lastMeasuredPoint!.x},125`}
                        fill="#111827"
                        opacity="0.06"
                      />
                      <polyline
                        points={chartPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="none"
                        stroke="#111827"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </>
                  )}

                  {chartPoints.map((pt, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === chartPoints.length - 1;
                    return (
                      <g key={pt.id}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isLast ? 5 : 4}
                          fill={isLast ? '#F2C811' : '#111827'}
                          stroke={isLast ? '#111827' : '#FFFFFF'}
                          strokeWidth={isLast ? 2 : 1.5}
                        />
                        {(isFirst || isLast) && (
                          <>
                            <text
                              x={pt.x}
                              y={Math.max(12, pt.y - 10)}
                              textAnchor="middle"
                              fill="#111827"
                              fontFamily="Archivo, sans-serif"
                              fontSize="10"
                              fontWeight="700"
                            >
                              {formatDecimalPtBr(pt.heightCm, 1)} cm
                            </text>
                            <text
                              x={pt.x}
                              y="142"
                              textAnchor="middle"
                              fill={isLast ? '#111827' : '#5C5F60'}
                              fontFamily="Lato, sans-serif"
                              fontSize="10"
                              fontWeight={isLast ? '700' : '400'}
                            >
                              {pt.assessedAt ? formatDatePtBr(pt.assessedAt) : 'Atual (pend.)'}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>

            {totalPendencies > 0 && (
              <div
                role="alert"
                className="flex flex-col items-start justify-between gap-3 rounded border border-warning bg-warning-bg p-3.5 text-on-warning-bg sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                  <div className="text-xs">
                    <span className="block font-bold">Campos pendentes nas medições</span>
                    <span>
                      Pendente:{' '}
                      <strong>{pendingFieldNames.join(', ')}</strong>.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('cadastro_crescimento')}
                  className="shrink-0 rounded bg-warning px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
                >
                  Completar dados
                </button>
              </div>
            )}
          </article>
        </section>

        {/* Right (5 cols): Características do Jogador (Radar Técnico Real) */}
        <section aria-label="Características do Jogador" className="flex lg:col-span-5">
          <article className="flex w-full flex-col justify-between gap-5 rounded-md border border-border-subtle bg-card-surface p-5 shadow-sm sm:p-6">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <div className="flex items-center gap-2.5">
                <span className="h-6 w-1.5 rounded-full bg-gold-accent" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold text-on-card-surface">
                    Características do Jogador
                  </h3>
                  <p className="text-xs text-text-muted tabular-nums">
                    {radar && radar.matchesPlayed > 0
                      ? `Radar percentual · ${radar.matchesPlayed} jogo(s) no scout`
                      : 'Radar técnico normalizado por partida'}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-surface-subtle px-2.5 py-1 font-mono text-xs font-semibold text-on-surface-subtle tabular-nums">
                IDX {radar?.idxPct != null ? `${formatDecimalPtBr(radar.idxPct, 1)}%` : '—'}
              </span>
            </header>

            {!radar || radar.matchesPlayed === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 py-8 text-center">
                <p className="max-w-xs text-xs text-text-muted">
                  Nenhuma partida de scout lançada para este atleta ainda. Registre partidas no
                  Hub / Scout para calcular o radar técnico e comparar com a categoria.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('hub_scout')}
                  className="inline-flex items-center gap-1.5 rounded bg-header-dark px-3.5 py-2 text-xs font-bold text-white hover:bg-gray-800"
                >
                  Ir para Hub / Scout
                  <ArrowRight className="h-3.5 w-3.5 text-gold-accent" />
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col items-center justify-center py-1">
                  <HexagonRadarChart
                    axes={radar.axes}
                    secondaryMode="benchmark"
                    showPercentInLabels
                    ariaLabel={`Gráfico radar técnico de ${profileAthlete.fullName}`}
                  />
                </div>

                {/* Attribute Breakdown Bars */}
                <div className="flex flex-col gap-2.5">
                  {radar.axes.map((axis, idx) => (
                    <div key={axis.key} className="flex items-center justify-between gap-2.5">
                      <span
                        className="w-40 shrink-0 text-xs text-text-secondary"
                        title={`Total: ${axis.rawTotal} · Média: ${formatDecimalPtBr(axis.perMatchAvg, 2)} / jogo`}
                      >
                        {axis.label}
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-subtle">
                        <div
                          className={`h-full rounded-full ${barPalette[idx] || 'bg-header-dark'}`}
                          style={{ width: `${Math.min(100, Math.max(0, axis.valuePct))}%` }}
                        />
                      </div>
                      <span className="w-12 text-right font-mono text-xs font-semibold tabular-nums text-on-card-surface">
                        {formatDecimalPtBr(axis.valuePct, 0)}%
                      </span>
                    </div>
                  ))}
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-text-muted">
                  <span>Linha tracejada: {radar.benchmarkLabel}</span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('hub_scout')}
                    className="inline-flex items-center gap-1 font-bold text-on-card-surface hover:underline"
                  >
                    Ver Scout completo
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </footer>
              </>
            )}
          </article>
        </section>
      </div>

      {/* Read-only Modal: Cadastro Completo do Atleta (links to Cadastro & Crescimento for editing) */}
      <Modal
        open={summaryModalOpen}
        onClose={() => setSummaryModalOpen(false)}
        title={`Cadastro Completo — ${profileAthlete.fullName}`}
        subtitle="Prontuário federativo, vínculo e consentimento LGPD"
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded bg-surface-subtle p-3">
              <span className="block text-[10px] font-bold uppercase text-text-muted">
                Nome completo
              </span>
              <span className="text-sm font-bold text-on-card-surface">
                {profileAthlete.fullName}
              </span>
            </div>
            <div className="rounded bg-surface-subtle p-3">
              <span className="block text-[10px] font-bold uppercase text-text-muted">
                Apelido / Camisa / Matrícula
              </span>
              <span className="text-sm font-bold text-on-card-surface tabular-nums">
                {profileAthlete.shirtName || '—'} ·{' '}
                {profileAthlete.jerseyNumber != null ? `#${profileAthlete.jerseyNumber}` : 'S/N'} ·{' '}
                <span className="font-mono text-xs">{profileAthlete.externalCode}</span>
              </span>
            </div>
            <div className="rounded bg-surface-subtle p-3">
              <span className="block text-[10px] font-bold uppercase text-text-muted">
                Nascimento &amp; Idade
              </span>
              <span className="text-sm text-on-card-surface tabular-nums">
                {formatDatePtBr(profileAthlete.birthDate)} (
                {formatAgeYearsMonthsPtBr(profileAthlete.birthDate)})
              </span>
            </div>
            <div className="rounded bg-surface-subtle p-3">
              <span className="block text-[10px] font-bold uppercase text-text-muted">
                País &amp; Pé dominante
              </span>
              <span className="text-sm text-on-card-surface">
                {profileAthlete.nationality} · {FOOT_LABELS[profileAthlete.dominantFoot]}
              </span>
            </div>
            <div className="rounded bg-surface-subtle p-3">
              <span className="block text-[10px] font-bold uppercase text-text-muted">
                Vínculo / Fim do Contrato
              </span>
              <span className="text-sm text-on-card-surface tabular-nums">
                {profileAthlete.bondType || 'Não informado'}
                {profileAthlete.contractEndDate
                  ? ` · até ${formatDatePtBr(profileAthlete.contractEndDate)}`
                  : ''}
              </span>
            </div>
            <div className="rounded bg-surface-subtle p-3">
              <span className="block text-[10px] font-bold uppercase text-text-muted">
                Responsável legal
              </span>
              <span className="text-sm text-on-card-surface">
                {govCard?.guardianRestricted
                  ? 'Acesso restrito ao perfil do usuário'
                  : govCard?.primaryGuardian
                    ? `${govCard.primaryGuardian.fullName} (${govCard.primaryGuardian.relationship})`
                    : 'Não vinculado'}
              </span>
            </div>
            <div className="rounded bg-surface-subtle p-3">
              <span className="block text-[10px] font-bold uppercase text-text-muted">
                Documentos
              </span>
              <span className="text-sm font-bold text-on-card-surface tabular-nums">
                {govCard
                  ? `${govCard.documents.verified} verificado(s) de ${govCard.documents.total}`
                  : '—'}
              </span>
            </div>
            <div className="rounded bg-surface-subtle p-3">
              <span className="block text-[10px] font-bold uppercase text-text-muted">LGPD</span>
              <span
                className={`text-sm font-bold ${
                  lgpdStatus === 'ativo' ? 'text-success' : 'text-warning'
                }`}
              >
                {lgpdStatus ? LGPD_STATUS_LABELS[lgpdStatus] : 'Pendente'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-3">
            <button
              type="button"
              onClick={() => {
                setSummaryModalOpen(false);
                onNavigateTab('cadastro_crescimento');
              }}
              className="rounded bg-gold-accent px-4 py-2 text-xs font-bold text-on-gold-accent hover:opacity-90"
            >
              Editar / Gerenciar no Cadastro
            </button>
            <button
              type="button"
              onClick={() => setSummaryModalOpen(false)}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
            >
              Fechar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
