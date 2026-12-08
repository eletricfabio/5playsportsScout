import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  CalendarDays,
  Camera,
  Gauge,
  GitCompareArrows,
  LogOut,
  Palette,
  Plus,
  Ruler,
  Search,
  ShieldAlert,
  Trash2,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { AthleteComparisonView } from './components/AthleteComparisonView';
import { AthleteProfileView } from './components/AthleteProfileView';
import { AuthClubGate } from './components/AuthClubGate';
import { CareerTrophiesView } from './components/CareerTrophiesView';
import { ClinicalBioAnamnesisView } from './components/ClinicalBioAnamnesisView';
import { ClubAccessModal } from './components/ClubAccessModal';
import { HubScoutView } from './components/HubScoutView';
import { Modal } from './components/Modal';
import { PhysicalScienceView } from './components/PhysicalScienceView';
import { RegistrationGrowthView } from './components/RegistrationGrowthView';
import { ScheduleAgendaView } from './components/ScheduleAgendaView';
import { AthleteAvatar, ClubLogoBadge } from './components/ScoutVisualPrimitives';
import { SquadOverviewView } from './components/SquadOverviewView';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './components/StateFeedback';
import { ThemeCustomizerModal } from './components/ThemeCustomizerModal';
import { AuthSessionProvider, useAuthSession } from './contexts/AuthSessionContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { apiRequest } from './lib/apiClient';
import {
  formatCategoryOptionLabel,
  formatDatePtBr,
  formatDecimalPtBr,
  POSITION_LABELS,
  suggestCategoryIdForBirthDate,
} from './lib/formatters';
import { prepareCompressedImageUpload } from './lib/imageUpload';
import type {
  AthleteRecord,
  ClubSummary,
  DominantFoot,
  PaginatedResponse,
  TacticalPosition,
} from './types/api';

type ModuleTab =
  | 'elenco'
  | 'agenda'
  | 'perfil_atleta'
  | 'comparacao'
  | 'hub_scout'
  | 'fisico_gps'
  | 'cadastro_crescimento'
  | 'bio_anamnese'
  | 'carreira_trofeus';

const ALL_POSITIONS = Object.keys(POSITION_LABELS) as TacticalPosition[];

const NAV_TABS: Array<{ id: ModuleTab; label: string; icon: typeof BarChart3 }> = [
  { id: 'elenco', label: 'Elenco', icon: Users },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays },
  { id: 'perfil_atleta', label: 'Perfil do Atleta', icon: User },
  { id: 'comparacao', label: 'Comparar', icon: GitCompareArrows },
  { id: 'hub_scout', label: 'Hub / Scout', icon: BarChart3 },
  { id: 'fisico_gps', label: 'Físico / GPS', icon: Gauge },
  { id: 'cadastro_crescimento', label: 'Cadastro & Crescimento', icon: Ruler },
  { id: 'bio_anamnese', label: 'Bioimpedância & Anamnese', icon: Activity },
  { id: 'carreira_trofeus', label: 'Carreira & Troféus', icon: Award },
];

export default function App() {
  return (
    <AuthSessionProvider>
      <ThemeProvider>
        <AppWorkspace />
      </ThemeProvider>
    </AuthSessionProvider>
  );
}

function AppWorkspace() {
  const {
    authInitialized,
    firebaseUser,
    authUser,
    selectedClubId,
    categories,
    selectedCategoryId,
    workspaceEntered,
    apiContext,
    activeClub,
    activeRoles,
    canCreateAthlete,
    canManageAccess,
    updateClubInState,
    syncSession,
    exitWorkspace,
    logout,
  } = useAuthSession();

  // Roster & Active Athlete
  const [athletes, setAthletes] = useState<AthleteRecord[]>([]);
  const [athletesLoading, setAthletesLoading] = useState(false);
  const [athletesError, setAthletesError] = useState<unknown>(null);
  const [athleteSearch, setAthleteSearch] = useState('');
  const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ModuleTab>('elenco');
  const [squadRefreshSignal, setSquadRefreshSignal] = useState(0);
  const [compareIds, setCompareIds] = useState<{ a: string | null; b: string | null }>({
    a: null,
    b: null,
  });

  // Create Athlete modal
  const [newAthleteOpen, setNewAthleteOpen] = useState(false);
  const [creatingAthlete, setCreatingAthlete] = useState(false);
  const [createAthleteError, setCreateAthleteError] = useState<unknown>(null);
  const [aExternalCode, setAExternalCode] = useState('');
  const [aFullName, setAFullName] = useState('');
  const [aShirtName, setAShirtName] = useState('');
  const [aJerseyNumber, setAJerseyNumber] = useState('');
  const [aBirthDate, setABirthDate] = useState('');
  const [aCategoryId, setACategoryId] = useState('');
  const [aCategoryManual, setACategoryManual] = useState(false);
  const [aFoot, setAFoot] = useState<DominantFoot>('direito');
  const [aPrimaryPos, setAPrimaryPos] = useState<TacticalPosition>('CA');
  const [aSecondaryPos, setASecondaryPos] = useState('');
  const [aBondType, setABondType] = useState('Formação Base');
  const [aPhotoDataUrl, setAPhotoDataUrl] = useState<string | null>(null);

  // Club Access, Club Logo & Theme Modals
  const [accessModalOpen, setAccessModalOpen] = useState(false);
  const [clubLogoModalOpen, setClubLogoModalOpen] = useState(false);
  const [clubLogoSaving, setClubLogoSaving] = useState(false);
  const [clubLogoError, setClubLogoError] = useState<unknown>(null);
  const [themeModalOpen, setThemeModalOpen] = useState(false);

  useEffect(() => {
    if (!workspaceEntered || !selectedClubId) {
      setAthletes([]);
      setSelectedAthleteId(null);
      setCompareIds({ a: null, b: null });
      setAccessModalOpen(false);
      setClubLogoModalOpen(false);
      setThemeModalOpen(false);
    }
  }, [workspaceEntered, selectedClubId]);

  const loadAthletes = useCallback(async () => {
    if (!workspaceEntered || !selectedClubId) return;
    setAthletesLoading(true);
    setAthletesError(null);
    try {
      const res = await apiRequest<PaginatedResponse<AthleteRecord>>('/athletes', {
        context: apiContext,
        query: {
          page: 1,
          limit: 100,
          categoryId: selectedCategoryId || undefined,
          search: athleteSearch.trim() || undefined,
        },
      });
      setAthletes(res.data);
      setSelectedAthleteId((prev) => {
        if (prev && res.data.some((a) => a.id === prev)) return prev;
        return res.data[0]?.id ?? null;
      });
    } catch (err) {
      setAthletesError(err);
    } finally {
      setAthletesLoading(false);
    }
  }, [workspaceEntered, selectedClubId, apiContext, selectedCategoryId, athleteSearch]);

  useEffect(() => {
    void loadAthletes();
  }, [loadAthletes]);

  function openNewAthleteModal() {
    setACategoryId(selectedCategoryId ?? '');
    setACategoryManual(Boolean(selectedCategoryId));
    setAPhotoDataUrl(null);
    setCreateAthleteError(null);
    setNewAthleteOpen(true);
  }

  async function handleSelectNewAthletePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCreateAthleteError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file, { maxDimension: 320 });
      setAPhotoDataUrl(prepared.dataUrl);
    } catch (err) {
      setCreateAthleteError(err);
    }
  }

  async function handleUploadClubLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedClubId) return;
    setClubLogoSaving(true);
    setClubLogoError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file, { maxDimension: 320 });
      const fd = new FormData();
      fd.append('file', prepared.file);
      const res = await apiRequest<{ data: ClubSummary }>(`/clubs/${selectedClubId}/logo`, {
        method: 'POST',
        context: apiContext,
        formData: fd,
      });
      updateClubInState(res.data);
    } catch (err) {
      setClubLogoError(err);
    } finally {
      setClubLogoSaving(false);
    }
  }

  async function handleRemoveClubLogo() {
    if (!selectedClubId) return;
    setClubLogoSaving(true);
    setClubLogoError(null);
    try {
      const res = await apiRequest<{ data: ClubSummary }>(`/clubs/${selectedClubId}/logo`, {
        method: 'DELETE',
        context: apiContext,
      });
      updateClubInState(res.data);
    } catch (err) {
      setClubLogoError(err);
    } finally {
      setClubLogoSaving(false);
    }
  }

  async function handleCreateAthlete(e: FormEvent) {
    e.preventDefault();
    setCreatingAthlete(true);
    setCreateAthleteError(null);
    try {
      const res = await apiRequest<{ data: AthleteRecord }>('/athletes', {
        method: 'POST',
        context: apiContext,
        body: {
          primaryCategoryId: aCategoryId || null,
          externalCode: aExternalCode.trim(),
          fullName: aFullName.trim(),
          shirtName: aShirtName.trim() || null,
          jerseyNumber: aJerseyNumber ? Number(aJerseyNumber) : null,
          birthDate: aBirthDate,
          dominantFoot: aFoot,
          primaryPosition: aPrimaryPos,
          secondaryPosition: (aSecondaryPos as TacticalPosition) || null,
          bondType: aBondType.trim() || null,
          photoStorageKey: aPhotoDataUrl || null,
        },
      });
      setNewAthleteOpen(false);
      setAExternalCode('');
      setAFullName('');
      setAShirtName('');
      setAJerseyNumber('');
      setABirthDate('');
      setACategoryManual(false);
      setAPhotoDataUrl(null);
      await loadAthletes();
      setSquadRefreshSignal((n) => n + 1);
      setSelectedAthleteId(res.data.id);
    } catch (err) {
      setCreateAthleteError(err);
    } finally {
      setCreatingAthlete(false);
    }
  }

  if (!authInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas-bg p-6">
        <div className="w-full max-w-4xl">
          <LoadingCardGrid cards={4} />
        </div>
      </div>
    );
  }

  if (!firebaseUser || !workspaceEntered || !selectedClubId) {
    return <AuthClubGate />;
  }

  const activeAthlete = athletes.find((a) => a.id === selectedAthleteId) ?? null;
  const isSingleAthleteTab =
    activeTab !== 'elenco' &&
    activeTab !== 'comparacao' &&
    activeTab !== 'agenda' &&
    activeTab !== 'fisico_gps';
  const canManageSchedule = activeRoles.some(
    (r) =>
      r === 'coordenador_tecnico' ||
      r === 'diretor' ||
      r === 'scout_analista' ||
      r === 'medico_fisiologia',
  );

  return (
    <div className="min-h-screen bg-canvas-bg text-on-canvas-bg">
      {/* Power BI Executive Header */}
      <header className="border-b-4 border-header-accent bg-header-bg text-on-header-bg">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Zona 1: Identidade + Clube */}
          <div className="flex items-center gap-3 shrink-0">
            {activeClub?.logoStorageKey ? (
              <ClubLogoBadge
                logoStorageKey={activeClub.logoStorageKey}
                shortCode={activeClub.shortCode}
                name={activeClub.name}
                size="sm"
              />
            ) : (
              <img
                src="/assets/aistudio/logo_insta_perfil_br_308c75.png_acbb1053.png"
                alt="5Play Sports"
                className="h-8 w-8 rounded object-cover"
              />
            )}
            <div>
              <h1 className="font-display text-sm font-bold leading-tight whitespace-nowrap">
                5Play Sports Scout
              </h1>
              <div className="flex items-center gap-1.5">
                <p className="text-[11px] text-header-muted whitespace-nowrap">
                  {activeClub ? `${activeClub.shortCode} · ${activeClub.name}` : 'Clube'}
                </p>
                {canManageAccess && activeClub && (
                  <button
                    type="button"
                    onClick={() => {
                      setClubLogoError(null);
                      setClubLogoModalOpen(true);
                    }}
                    title="Personalizar logotipo/escudo do clube"
                    className="inline-flex items-center gap-1 rounded border border-header-border px-1.5 py-0.5 text-[10px] font-bold text-header-accent hover:bg-header-hover"
                  >
                    <Camera className="h-2.5 w-2.5" />
                    Logo
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Zona 2: Abas de Navegação Principais */}
          <nav
            aria-label="Módulos do sistema"
            className="flex items-center gap-1 overflow-x-auto"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-3 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? 'bg-header-accent text-on-header-accent'
                      : 'text-on-header-bg/85 hover:bg-header-hover hover:text-on-header-bg'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: Acessos, Cores, Troca de Clube & Sessão */}
          <div className="flex items-center gap-2 shrink-0">
            {canManageAccess && (
              <button
                type="button"
                onClick={() => setAccessModalOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-header-border px-2.5 py-1.5 text-xs font-bold text-on-header-bg hover:bg-header-hover"
              >
                <UserPlus className="h-3.5 w-3.5 text-header-accent" />
                Liberar Acessos
              </button>
            )}
            <button
              type="button"
              onClick={() => setThemeModalOpen(true)}
              title="Personalizar cores do layout"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-header-border px-2.5 py-1.5 text-xs font-bold text-on-header-bg hover:bg-header-hover"
            >
              <Palette className="h-3.5 w-3.5 text-header-accent" />
              Cores
            </button>
            <button
              type="button"
              onClick={exitWorkspace}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-header-border px-2.5 py-1.5 text-xs font-bold text-on-header-bg hover:bg-header-hover"
            >
              <Building2 className="h-3.5 w-3.5 text-header-accent" />
              Trocar Clube
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              title={`Encerrar sessão (${authUser?.email || firebaseUser.email})`}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-header-border px-2.5 py-1.5 text-xs font-bold text-on-header-bg hover:bg-header-hover"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      {/* Barra de Seleção de Atleta & Contexto (módulos individuais) */}
      {isSingleAthleteTab && (
        <div className="border-b border-border-subtle bg-card-surface">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                value={athleteSearch}
                onChange={(e) => setAthleteSearch(e.target.value)}
                placeholder="Buscar atleta ou código..."
                className="w-52 rounded border border-border-strong bg-card-surface py-1.5 pl-8 pr-2.5 text-xs text-on-card-surface focus:border-header-dark focus:outline-none"
              />
            </div>

            <select
              aria-label="Selecionar atleta ativo"
              value={selectedAthleteId ?? ''}
              onChange={(e) => setSelectedAthleteId(e.target.value || null)}
              className="min-w-[230px] rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface focus:border-header-dark focus:outline-none"
            >
              {athletes.length === 0 ? (
                <option value="">Nenhum atleta cadastrado</option>
              ) : (
                athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.jerseyNumber != null ? `#${a.jerseyNumber} · ` : ''}
                    {a.fullName} ({a.primaryPosition})
                  </option>
                ))
              )}
            </select>

            {activeAthlete && (
              <div className="text-xs text-text-secondary tabular-nums">
                <span className="font-bold text-on-card-surface">
                  {activeAthlete.primaryCategoryName || 'Sem categoria'}
                </span>
                {' · '}
                <span>{formatDecimalPtBr(activeAthlete.ageYears, 1)} anos</span>
                {' · '}
                <span>Nasc. {formatDatePtBr(activeAthlete.birthDate)}</span>
                {' · '}
                <span
                  className={
                    activeAthlete.latestLgpdStatus === 'ativo'
                      ? 'font-bold text-success'
                      : 'font-bold text-warning'
                  }
                >
                  LGPD: {activeAthlete.latestLgpdStatus || 'Pendente'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
              {canCreateAthlete && (
                <button
                  type="button"
                  onClick={openNewAthleteModal}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
                >
                  <Plus className="h-3.5 w-3.5 text-gold-accent" />
                  Novo Atleta
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Área Principal dos Módulos em Cards */}
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {Boolean(athletesError) && (
          <div className="mb-4">
            <ErrorAlertCard error={athletesError} onRetry={() => void loadAthletes()} />
          </div>
        )}

        {activeTab === 'elenco' ? (
          <SquadOverviewView
            context={apiContext}
            categories={categories}
            activeAthleteId={selectedAthleteId}
            canCreateAthlete={canCreateAthlete}
            onSelectAthleteAndNavigate={(athleteId, tab) => {
              setSelectedAthleteId(athleteId);
              setActiveTab(tab);
            }}
            onCompareAthletes={(athleteAId, athleteBId) => {
              setCompareIds({ a: athleteAId, b: athleteBId ?? null });
              setActiveTab('comparacao');
            }}
            onOpenNewAthlete={openNewAthleteModal}
            refreshSignal={squadRefreshSignal}
          />
        ) : activeTab === 'agenda' ? (
          <ScheduleAgendaView
            context={apiContext}
            categories={categories}
            canEdit={canManageSchedule}
            onNavigateAthleteTab={(athleteId, tab) => {
              setSelectedAthleteId(athleteId);
              setActiveTab(tab);
            }}
            onNavigateClubTab={(tab) => setActiveTab(tab)}
          />
        ) : activeTab === 'fisico_gps' ? (
          <PhysicalScienceView
            apiContext={apiContext}
            athletes={athletes}
            categories={categories}
            selectedAthleteId={selectedAthleteId}
            onSelectAthleteId={(id) => setSelectedAthleteId(id)}
            canEdit={canManageSchedule}
          />
        ) : activeTab === 'comparacao' ? (
          <AthleteComparisonView
            athletes={athletes}
            initialAthleteAId={compareIds.a ?? selectedAthleteId}
            initialAthleteBId={compareIds.b}
            context={apiContext}
            onBackToSquad={() => setActiveTab('elenco')}
          />
        ) : athletesLoading && !activeAthlete ? (
          <LoadingCardGrid cards={6} />
        ) : !activeAthlete ? (
          <EmptyStateCard
            title="Nenhum atleta disponível neste contexto"
            description="Cadastre o primeiro atleta do clube ou ajuste o filtro de busca e categoria para visualizar os painéis analíticos."
            icon={<Users className="h-5 w-5" />}
            action={
              canCreateAthlete && (
                <button
                  type="button"
                  onClick={openNewAthleteModal}
                  className="inline-flex items-center gap-1.5 rounded bg-header-dark px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-4 w-4 text-gold-accent" />
                  Cadastrar Primeiro Atleta
                </button>
              )
            }
          />
        ) : (
          <>
            {activeAthlete.isMinor &&
              activeAthlete.latestLgpdStatus !== 'ativo' &&
              activeTab !== 'cadastro_crescimento' && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/40 bg-warning-bg px-4 py-2.5 text-xs text-on-warning-bg">
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className="h-4 w-4 shrink-0 text-warning" />
                    <span>
                      <strong>Governança LGPD Pendente para Menor:</strong> Os módulos continuam
                      liberados para a comissão do clube. Quando desejar, vincule o responsável
                      legal e registre o termo LGPD.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('cadastro_crescimento')}
                    className="shrink-0 rounded bg-header-dark px-3 py-1 font-bold text-white hover:bg-gray-800"
                  >
                    Regularizar Responsável &amp; LGPD
                  </button>
                </div>
              )}

            {activeTab === 'perfil_atleta' && (
              <AthleteProfileView
                athlete={activeAthlete}
                clubName={activeClub?.name || 'Clube'}
                context={apiContext}
                activeRoles={activeRoles}
                onAthleteUpdated={() => {
                  void loadAthletes();
                  setSquadRefreshSignal((n) => n + 1);
                }}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onCompareWithAthlete={(athleteId) => {
                  setCompareIds({ a: athleteId, b: null });
                  setActiveTab('comparacao');
                }}
              />
            )}

            {activeTab === 'hub_scout' && (
              <HubScoutView
                athlete={activeAthlete}
                categories={categories}
                context={apiContext}
                activeRoles={activeRoles}
              />
            )}

            {activeTab === 'cadastro_crescimento' && (
              <RegistrationGrowthView
                athlete={activeAthlete}
                categories={categories}
                context={apiContext}
                activeRoles={activeRoles}
                onAthleteUpdated={() => {
                  void loadAthletes();
                  setSquadRefreshSignal((n) => n + 1);
                }}
              />
            )}

            {activeTab === 'bio_anamnese' && (
              <ClinicalBioAnamnesisView
                athlete={activeAthlete}
                context={apiContext}
                activeRoles={activeRoles}
                canManageAccess={canManageAccess}
                onOpenAccessModal={() => setAccessModalOpen(true)}
              />
            )}

            {activeTab === 'carreira_trofeus' && (
              <CareerTrophiesView
                athlete={activeAthlete}
                context={apiContext}
                canEdit={canCreateAthlete}
              />
            )}
          </>
        )}
      </main>

      {/* Modal: Cadastrar Novo Atleta */}
      <Modal
        open={newAthleteOpen}
        onClose={() => setNewAthleteOpen(false)}
        title="Cadastrar Novo Atleta"
        subtitle={activeClub ? `Clube: ${activeClub.name}` : undefined}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateAthlete} className="space-y-4">
          {Boolean(createAthleteError) && <ErrorAlertCard error={createAthleteError} />}

          {/* Foto do Atleta */}
          <div className="flex flex-wrap items-center gap-4 rounded-md border border-border-subtle bg-surface-subtle p-3">
            <AthleteAvatar
              photoStorageKey={aPhotoDataUrl}
              fullName={aFullName || 'Novo Atleta'}
              jerseyNumber={aJerseyNumber ? Number(aJerseyNumber) : null}
              size="md"
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-on-card-surface">
                Foto de Perfil do Atleta (opcional)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle">
                  <Camera className="h-3.5 w-3.5 text-header-dark" />
                  Enviar Foto
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSelectNewAthletePhoto}
                    className="hidden"
                  />
                </label>
                {aPhotoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setAPhotoDataUrl(null)}
                    className="inline-flex items-center gap-1 rounded border border-border-strong bg-card-surface px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-surface-subtle"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover
                  </button>
                )}
              </div>
              <span className="text-[11px] text-text-muted">PNG, JPEG ou WebP otimizado automaticamente.</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Código Externo / Matrícula *
              </label>
              <input
                type="text"
                required
                value={aExternalCode}
                onChange={(e) => setAExternalCode(e.target.value)}
                placeholder="Ex.: ATL-2026-001"
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Data de Nascimento *
              </label>
              <input
                type="date"
                required
                value={aBirthDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setABirthDate(nextDate);
                  if (!aCategoryManual) {
                    const suggested = suggestCategoryIdForBirthDate(nextDate, categories);
                    if (suggested) setACategoryId(suggested);
                  }
                }}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-text-secondary">
                Nome Completo *
              </label>
              <input
                type="text"
                required
                value={aFullName}
                onChange={(e) => setAFullName(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Nome de Camisa</label>
              <input
                type="text"
                value={aShirtName}
                onChange={(e) => setAShirtName(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">Número Camisa</label>
              <input
                type="number"
                min={1}
                max={99}
                value={aJerseyNumber}
                onChange={(e) => setAJerseyNumber(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Categoria (Sub-6 ao Profissional)
              </label>
              <select
                value={aCategoryId}
                onChange={(e) => {
                  setACategoryId(e.target.value);
                  setACategoryManual(true);
                }}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="">Automática pela idade</option>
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
                value={aFoot}
                onChange={(e) => setAFoot(e.target.value as DominantFoot)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="direito">Destro (Direito)</option>
                <option value="esquerdo">Canhoto (Esquerdo)</option>
                <option value="ambidestro">Ambidestro</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary">
                Posição Principal *
              </label>
              <select
                value={aPrimaryPos}
                onChange={(e) => setAPrimaryPos(e.target.value as TacticalPosition)}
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
                value={aSecondaryPos}
                onChange={(e) => setASecondaryPos(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="">Nenhuma</option>
                {ALL_POSITIONS.filter((p) => p !== aPrimaryPos).map((p) => (
                  <option key={p} value={p}>
                    {POSITION_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-text-secondary">Tipo de Vínculo</label>
              <input
                type="text"
                value={aBondType}
                onChange={(e) => setABondType(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewAthleteOpen(false)}
              className="rounded border border-border-strong px-4 py-2 text-xs font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creatingAthlete}
              className="rounded bg-header-dark px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {creatingAthlete ? 'Cadastrando...' : 'Salvar Atleta'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Logotipo / Escudo do Clube */}
      <Modal
        open={clubLogoModalOpen}
        onClose={() => setClubLogoModalOpen(false)}
        title="Logotipo / Escudo do Clube"
        subtitle={activeClub ? `${activeClub.shortCode} · ${activeClub.name}` : undefined}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          {Boolean(clubLogoError) && <ErrorAlertCard error={clubLogoError} />}

          <div className="flex items-center gap-4 rounded-md border border-border-subtle bg-surface-subtle p-4">
            <ClubLogoBadge
              logoStorageKey={activeClub?.logoStorageKey}
              shortCode={activeClub?.shortCode || '5PLAY'}
              name={activeClub?.name || 'Clube'}
              size="md"
            />
            <div className="text-xs text-text-secondary">
              <p className="font-bold text-on-card-surface">
                {activeClub?.name}
              </p>
              <p className="mt-0.5 text-text-muted">
                Exibido no cabeçalho superior e na seleção de clubes. Formatos PNG, JPEG ou WebP.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded bg-header-dark px-4 py-2 text-xs font-bold text-white hover:bg-gray-800 ${
                clubLogoSaving ? 'pointer-events-none opacity-60' : ''
              }`}
            >
              <Camera className="h-3.5 w-3.5 text-gold-accent" />
              {clubLogoSaving ? 'Enviando...' : 'Enviar Novo Logotipo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={clubLogoSaving}
                onChange={handleUploadClubLogo}
                className="hidden"
              />
            </label>

            {activeClub?.logoStorageKey && (
              <button
                type="button"
                disabled={clubLogoSaving}
                onClick={() => void handleRemoveClubLogo()}
                className="inline-flex items-center gap-1.5 rounded border border-border-strong px-3 py-2 text-xs font-bold text-danger hover:bg-surface-subtle disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover Logotipo
              </button>
            )}
          </div>
        </div>
      </Modal>

      <ClubAccessModal
        open={accessModalOpen}
        onClose={() => setAccessModalOpen(false)}
        clubId={selectedClubId}
        clubName={activeClub?.name || 'Clube'}
        categories={categories}
        currentUserId={authUser?.id}
        onCurrentUserRolesChanged={syncSession}
      />

      <ThemeCustomizerModal
        open={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
      />
    </div>
  );
}
