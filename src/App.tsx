import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  LogOut,
  Plus,
  Ruler,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { AuthClubGate } from './components/AuthClubGate';
import { CareerTrophiesView } from './components/CareerTrophiesView';
import { ClinicalBioAnamnesisView } from './components/ClinicalBioAnamnesisView';
import { HubScoutView } from './components/HubScoutView';
import { Modal } from './components/Modal';
import { RegistrationGrowthView } from './components/RegistrationGrowthView';
import { EmptyStateCard, ErrorAlertCard, LoadingCardGrid } from './components/StateFeedback';
import { apiRequest, type ApiContextHeaders } from './lib/apiClient';
import {
  isCurrentFirebaseEmailVerified,
  logoutFirebase,
  subscribeAuthState,
} from './lib/firebase';
import { formatDatePtBr, formatDecimalPtBr, POSITION_LABELS, ROLE_LABELS } from './lib/formatters';
import type {
  AthleteRecord,
  AuthenticatedUser,
  CategorySummary,
  ClubInvitationRecord,
  ClubSummary,
  DominantFoot,
  PaginatedResponse,
  RbacRole,
  TacticalPosition,
} from './types/api';

type ModuleTab = 'hub_scout' | 'cadastro_crescimento' | 'bio_anamnese' | 'carreira_trofeus';

const ALL_POSITIONS = Object.keys(POSITION_LABELS) as TacticalPosition[];

const NAV_TABS: Array<{ id: ModuleTab; label: string; icon: typeof BarChart3 }> = [
  { id: 'hub_scout', label: 'Hub / Scout', icon: BarChart3 },
  { id: 'cadastro_crescimento', label: 'Cadastro & Crescimento', icon: Ruler },
  { id: 'bio_anamnese', label: 'Bioimpedância & Anamnese', icon: Activity },
  { id: 'carreira_trofeus', label: 'Carreira & Troféus', icon: Award },
];

export default function App() {
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [firebaseEmail, setFirebaseEmail] = useState<string | null>(null);
  const [firebaseEmailVerified, setFirebaseEmailVerified] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);

  const [authUser, setAuthUser] = useState<AuthenticatedUser | null>(null);
  const [clubs, setClubs] = useState<ClubSummary[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [workspaceEntered, setWorkspaceEntered] = useState(false);

  const [sessionLoading, setSessionLoading] = useState(false);
  const [sessionError, setSessionError] = useState<unknown>(null);

  // Roster & Active Athlete
  const [athletes, setAthletes] = useState<AthleteRecord[]>([]);
  const [athletesLoading, setAthletesLoading] = useState(false);
  const [athletesError, setAthletesError] = useState<unknown>(null);
  const [athleteSearch, setAthleteSearch] = useState('');
  const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ModuleTab>('hub_scout');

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
  const [aFoot, setAFoot] = useState<DominantFoot>('direito');
  const [aPrimaryPos, setAPrimaryPos] = useState<TacticalPosition>('CA');
  const [aSecondaryPos, setASecondaryPos] = useState('');
  const [aBondType, setABondType] = useState('Formação Base');

  // Club Invitations Modal (Director / Coordinator)
  const [invitationsOpen, setInvitationsOpen] = useState(false);
  const [invitations, setInvitations] = useState<ClubInvitationRecord[]>([]);
  const [invitationsLoading, setInvitationsLoading] = useState(false);
  const [invitationsError, setInvitationsError] = useState<unknown>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<RbacRole>('scout_analista');
  const [inviteCategoryId, setInviteCategoryId] = useState('');
  const [submittingInvite, setSubmittingInvite] = useState(false);

  // Subscribe to Firebase Web SDK auth state
  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      setFirebaseUid(user ? user.uid : null);
      setFirebaseEmail(user ? (user.email ?? user.displayName ?? user.uid) : null);
      setFirebaseEmailVerified(user ? user.emailVerified : true);
      setAuthInitialized(true);
      if (!user) {
        setAuthUser(null);
        setClubs([]);
        setSelectedClubId(null);
        setCategories([]);
        setSelectedCategoryId(null);
        setWorkspaceEntered(false);
        setAthletes([]);
        setSelectedAthleteId(null);
        setInvitationsOpen(false);
      }
    });
    return unsub;
  }, []);

  const loadUserAndClubs = useCallback(async () => {
    if (!firebaseUid) return;
    setSessionLoading(true);
    setSessionError(null);
    setFirebaseEmailVerified(isCurrentFirebaseEmailVerified());
    try {
      const meRes = await apiRequest<{ data: AuthenticatedUser }>('/me');
      const clubsRes = await apiRequest<{ data: ClubSummary[] }>('/clubs');
      setAuthUser(meRes.data);
      setClubs(clubsRes.data);

      setSelectedClubId((prev) => {
        if (prev && clubsRes.data.some((c) => c.id === prev)) return prev;
        return clubsRes.data[0]?.id ?? null;
      });
    } catch (err) {
      setSessionError(err);
    } finally {
      setSessionLoading(false);
    }
  }, [firebaseUid]);

  useEffect(() => {
    if (firebaseUid) {
      void loadUserAndClubs();
    }
  }, [firebaseUid, loadUserAndClubs]);

  // Load categories when club changes
  useEffect(() => {
    if (!firebaseEmail || !selectedClubId) {
      setCategories([]);
      return;
    }
    let active = true;
    apiRequest<{ data: CategorySummary[] }>(`/clubs/${selectedClubId}/categories`, {
      context: { clubId: selectedClubId },
    })
      .then((res) => {
        if (active) setCategories(res.data);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, [firebaseEmail, selectedClubId]);

  const apiContext: ApiContextHeaders = useMemo(
    () => ({
      clubId: selectedClubId,
      categoryId: selectedCategoryId,
    }),
    [selectedClubId, selectedCategoryId],
  );

  const activeRoles: RbacRole[] = useMemo(() => {
    if (!authUser || !selectedClubId) return [];
    const matched = authUser.memberships.filter(
      (m) =>
        m.clubId === selectedClubId &&
        m.isActive &&
        (m.categoryId === null || !selectedCategoryId || m.categoryId === selectedCategoryId),
    );
    return Array.from(new Set(matched.map((m) => m.role)));
  }, [authUser, selectedClubId, selectedCategoryId]);

  const canCreateAthlete = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor', 'scout_analista'].includes(r),
  );
  const canManageAccess = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor'].includes(r),
  );

  const loadInvitations = useCallback(async () => {
    if (!selectedClubId) return;
    setInvitationsLoading(true);
    setInvitationsError(null);
    try {
      const res = await apiRequest<{ data: ClubInvitationRecord[] }>(
        `/clubs/${selectedClubId}/invitations`,
        { context: { clubId: selectedClubId } },
      );
      setInvitations(res.data);
    } catch (err) {
      setInvitationsError(err);
    } finally {
      setInvitationsLoading(false);
    }
  }, [selectedClubId]);

  async function handleCreateInvitation(e: FormEvent) {
    e.preventDefault();
    if (!selectedClubId || !inviteEmail.trim()) return;
    setSubmittingInvite(true);
    setInvitationsError(null);
    try {
      await apiRequest<{ data: { id: string } }>(`/clubs/${selectedClubId}/invitations`, {
        method: 'POST',
        context: { clubId: selectedClubId },
        body: {
          email: inviteEmail.trim(),
          role: inviteRole,
          categoryId: inviteCategoryId || null,
        },
      });
      setInviteEmail('');
      await loadInvitations();
    } catch (err) {
      setInvitationsError(err);
    } finally {
      setSubmittingInvite(false);
    }
  }

  async function handleRevokeInvitation(invitationId: string) {
    if (!selectedClubId) return;
    setInvitationsError(null);
    try {
      await apiRequest(`/clubs/${selectedClubId}/invitations/${invitationId}`, {
        method: 'DELETE',
        context: { clubId: selectedClubId },
      });
      await loadInvitations();
    } catch (err) {
      setInvitationsError(err);
    }
  }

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
        },
      });
      setNewAthleteOpen(false);
      setAExternalCode('');
      setAFullName('');
      setAShirtName('');
      setAJerseyNumber('');
      setABirthDate('');
      await loadAthletes();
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

  if (!firebaseEmail || !workspaceEntered || !selectedClubId) {
    return (
      <AuthClubGate
        firebaseEmail={firebaseEmail}
        firebaseEmailVerified={firebaseEmailVerified}
        authUser={authUser}
        clubs={clubs}
        selectedClubId={selectedClubId}
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        authError={sessionError}
        loadingSession={sessionLoading}
        onAuthenticated={() => void loadUserAndClubs()}
        onSelectClub={(cid) => {
          setSelectedClubId(cid);
          setSelectedCategoryId(null);
        }}
        onSelectCategory={setSelectedCategoryId}
        onEnterWorkspace={() => setWorkspaceEntered(true)}
      />
    );
  }

  const activeClub = clubs.find((c) => c.id === selectedClubId) ?? null;
  const activeAthlete = athletes.find((a) => a.id === selectedAthleteId) ?? null;

  return (
    <div className="min-h-screen bg-canvas-bg text-on-canvas-bg">
      {/* Power BI Executive Header */}
      <header className="border-b-4 border-gold-accent bg-header-dark text-on-header-dark">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Zona 1: Identidade + Clube */}
          <div className="flex items-center gap-3 shrink-0">
            <img
              src="/assets/aistudio/logo_insta_perfil_br_308c75.png_acbb1053.png"
              alt="5Play Sports"
              className="h-8 w-8 rounded object-cover"
            />
            <div>
              <h1 className="font-display text-sm font-bold leading-tight whitespace-nowrap">
                5Play Sports Scout
              </h1>
              <p className="text-[11px] text-gray-300 whitespace-nowrap">
                {activeClub ? `${activeClub.shortCode} · ${activeClub.name}` : 'Clube'}
              </p>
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
                      ? 'bg-gold-accent text-on-gold-accent'
                      : 'text-gray-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: Acessos, Troca de Clube & Sessão */}
          <div className="flex items-center gap-2 shrink-0">
            {canManageAccess && (
              <button
                type="button"
                onClick={() => {
                  setInvitationsOpen(true);
                  void loadInvitations();
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-white/20 px-2.5 py-1.5 text-xs font-bold text-gray-200 hover:bg-white/10"
              >
                <UserPlus className="h-3.5 w-3.5 text-gold-accent" />
                Liberar Acessos
              </button>
            )}
            <button
              type="button"
              onClick={() => setWorkspaceEntered(false)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-white/20 px-2.5 py-1.5 text-xs font-bold text-gray-200 hover:bg-white/10"
            >
              <Building2 className="h-3.5 w-3.5 text-gold-accent" />
              Trocar Clube
            </button>
            <button
              type="button"
              onClick={() => void logoutFirebase()}
              title={`Encerrar sessão (${authUser?.email || firebaseEmail})`}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-white/20 px-2.5 py-1.5 text-xs font-bold text-gray-200 hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </header>

      {/* Barra de Seleção de Atleta & Contexto */}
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
                onClick={() => {
                  setACategoryId(selectedCategoryId ?? '');
                  setCreateAthleteError(null);
                  setNewAthleteOpen(true);
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded bg-header-dark px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
              >
                <Plus className="h-3.5 w-3.5 text-gold-accent" />
                Novo Atleta
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Área Principal dos Módulos em Cards */}
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {Boolean(athletesError) && (
          <div className="mb-4">
            <ErrorAlertCard error={athletesError} onRetry={() => void loadAthletes()} />
          </div>
        )}

        {athletesLoading && !activeAthlete ? (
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
                  onClick={() => setNewAthleteOpen(true)}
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
                onAthleteUpdated={() => void loadAthletes()}
              />
            )}

            {activeTab === 'bio_anamnese' && (
              <ClinicalBioAnamnesisView
                athlete={activeAthlete}
                context={apiContext}
                activeRoles={activeRoles}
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
                onChange={(e) => setABirthDate(e.target.value)}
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
              <label className="block text-xs font-bold text-text-secondary">Categoria</label>
              <select
                value={aCategoryId}
                onChange={(e) => setACategoryId(e.target.value)}
                className="mt-1 w-full rounded border border-border-strong px-3 py-2 text-sm"
              >
                <option value="">Sem categoria</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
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

      {/* Modal: Liberar Acessos por E-mail (Google / Corporativo) */}
      <Modal
        open={invitationsOpen}
        onClose={() => setInvitationsOpen(false)}
        title="Liberar Acessos por E-mail"
        subtitle={
          activeClub
            ? `${activeClub.name} · Usuários que entrarem com Google usando o e-mail autorizado recebem o perfil automaticamente.`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-5">
          {Boolean(invitationsError) && (
            <ErrorAlertCard error={invitationsError} onRetry={() => void loadInvitations()} />
          )}

          <form
            onSubmit={handleCreateInvitation}
            className="space-y-3 rounded-md border border-border-subtle bg-surface-subtle p-4"
          >
            <h4 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
              Autorizar Novo E-mail no Clube
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-bold text-text-secondary">
                  E-mail Google ou Corporativo *
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="profissional@gmail.com"
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-text-secondary">
                  Perfil RBAC *
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as RbacRole)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm"
                >
                  {(Object.keys(ROLE_LABELS) as RbacRole[]).map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-text-secondary">
                  Categoria
                </label>
                <select
                  value={inviteCategoryId}
                  onChange={(e) => setInviteCategoryId(e.target.value)}
                  className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm"
                >
                  <option value="">Todas (Geral)</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingInvite}
                className="inline-flex items-center gap-1.5 rounded bg-header-dark px-4 py-2 text-xs font-bold text-white hover:bg-gray-800 disabled:opacity-60"
              >
                <UserPlus className="h-3.5 w-3.5 text-gold-accent" />
                {submittingInvite ? 'Liberando...' : 'Autorizar E-mail'}
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-text-secondary">
              Convites &amp; Liberações do Clube
            </h4>
            {invitationsLoading ? (
              <div className="h-16 rounded bg-surface-subtle" />
            ) : invitations.length === 0 ? (
              <p className="rounded border border-dashed border-border-subtle p-4 text-center text-xs text-text-muted">
                Nenhum e-mail autorizado cadastrado para este clube.
              </p>
            ) : (
              <div className="max-h-64 divide-y divide-border-subtle overflow-y-auto rounded border border-border-subtle">
                {invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-on-card-surface">{inv.email}</p>
                      <p className="text-text-muted">
                        {ROLE_LABELS[inv.role]}
                        {inv.categoryName ? ` · ${inv.categoryName}` : ' · Todas as categorias'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 font-bold uppercase ${
                          inv.status === 'aceito'
                            ? 'bg-success-bg text-success'
                            : inv.status === 'pendente'
                              ? 'bg-gold-soft text-on-card-surface'
                              : 'bg-surface-subtle text-text-muted'
                        }`}
                      >
                        {inv.status}
                      </span>
                      {inv.status === 'pendente' && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeInvitation(inv.id)}
                          title="Revogar convite"
                          className="rounded p-1 text-text-muted hover:bg-danger-bg hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
