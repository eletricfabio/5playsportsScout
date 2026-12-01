import { useEffect, useState, type FormEvent } from 'react';
import {
  Building2,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest } from '../lib/apiClient';
import {
  firebaseInitError,
  isFirebaseConfigured,
  loginWithEmailPassword,
  loginWithGooglePopup,
  logoutFirebase,
  missingFirebaseVars,
  translateFirebaseAuthError,
} from '../lib/firebase';
import { ROLE_LABELS } from '../lib/formatters';
import type {
  AuthenticatedUser,
  CategorySummary,
  ClubSummary,
  HealthStatusResponse,
} from '../types/api';
import { ErrorAlertCard } from './StateFeedback';

export function AuthClubGate({
  firebaseEmail,
  authUser,
  clubs,
  selectedClubId,
  categories,
  selectedCategoryId,
  authError,
  loadingSession,
  onAuthenticated,
  onSelectClub,
  onSelectCategory,
  onEnterWorkspace,
}: {
  firebaseEmail: string | null;
  authUser: AuthenticatedUser | null;
  clubs: ClubSummary[];
  selectedClubId: string | null;
  categories: CategorySummary[];
  selectedCategoryId: string | null;
  authError: unknown;
  loadingSession: boolean;
  onAuthenticated: () => void;
  onSelectClub: (clubId: string) => void;
  onSelectCategory: (categoryId: string | null) => void;
  onEnterWorkspace: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submittingMethod, setSubmittingMethod] = useState<'email' | 'google' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthStatusResponse | null>(null);

  const isAuthenticating = submittingMethod !== null;

  useEffect(() => {
    let active = true;
    apiRequest<HealthStatusResponse>('/status', { skipAuth: true })
      .then((data) => {
        if (active && data?.services) {
          setHealth(data);
        }
      })
      .catch(() => {
        if (active) {
          setHealth(null);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    if (isAuthenticating) return;
    setFormError(null);
    if (!email.trim() || !password) {
      setFormError('Informe o e-mail institucional e a senha.');
      return;
    }
    setSubmittingMethod('email');
    try {
      await loginWithEmailPassword(email.trim(), password);
      onAuthenticated();
    } catch (err) {
      setFormError(translateFirebaseAuthError(err));
    } finally {
      setSubmittingMethod(null);
    }
  }

  async function handleGoogleLogin() {
    if (isAuthenticating) return;
    setFormError(null);
    setSubmittingMethod('google');
    try {
      await loginWithGooglePopup();
      onAuthenticated();
    } catch (err) {
      setFormError(translateFirebaseAuthError(err));
    } finally {
      setSubmittingMethod(null);
    }
  }

  const activeClubMemberships =
    authUser && selectedClubId
      ? authUser.memberships.filter((m) => m.clubId === selectedClubId && m.isActive)
      : [];

  return (
    <div className="min-h-screen bg-canvas-bg">
      <header className="border-b-4 border-gold-accent bg-header-dark text-on-header-dark">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/logo_insta_perfil_br_308c75.png_acbb1053.png"
              alt="5Play Sports"
              className="h-9 w-9 rounded object-cover"
            />
            <div>
              <h1 className="font-display text-base font-bold tracking-tight">
                5Play Sports Scout
              </h1>
              <p className="text-xs text-gray-300">
                Plataforma Integrada de Performance, Maturação &amp; Medicina Esportiva
              </p>
            </div>
          </div>

          {firebaseEmail && (
            <button
              type="button"
              onClick={() => void logoutFirebase()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-white/20 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair ({firebaseEmail})
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Coluna Esquerda: Identidade e Segurança LGPD */}
          <section className="flex flex-col justify-between rounded-md border border-border-subtle bg-card-surface p-6 lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/logo_insta_perfil_pr_8ade9f.png_4a87e1f3.png"
                  alt="5Play Sports"
                  className="h-12 w-12 rounded border border-border-subtle object-cover"
                />
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Acesso Corporativo Multi-Clube
                  </span>
                  <h2 className="font-display text-xl font-bold text-on-card-surface">
                    Autenticação &amp; Escopo
                  </h2>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-text-secondary">
                Conecte-se com sua conta verificada no Firebase Authentication para acessar os
                painéis analíticos de scout, acompanhamento estatural e prontuários clínicos do
                clube selecionado.
              </p>

              <div className="mt-6 space-y-3 border-t border-border-subtle pt-5 text-xs text-text-secondary">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <div>
                    <p className="font-bold text-on-card-surface">
                      Segregação Clínica &amp; LGPD (Art. 11 e 14)
                    </p>
                    <p className="mt-0.5">
                      Dados de bioimpedância, anamnese e lesões de atletas menores exigem perfil
                      clínico autorizado e termo de consentimento vigente.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-bi-blue" />
                  <div>
                    <p className="font-bold text-on-card-surface">
                      Validação por ID Token &amp; RBAC
                    </p>
                    <p className="mt-0.5">
                      Todas as chamadas enviam o token JWT assinado pelo Firebase e o cabeçalho de
                      contexto <span className="font-mono">X-Club-Id</span>.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {health && (
              <div className="mt-6 border-t border-border-subtle pt-4 text-xs text-text-muted">
                <span>Infraestrutura API: </span>
                <span className="font-bold text-on-card-surface">
                  PostgreSQL ({health.services.postgres}) · Redis ({health.services.redis})
                </span>
              </div>
            )}
          </section>

          {/* Coluna Direita: Login Firebase + Seleção de Clube & Categoria */}
          <section className="rounded-md border border-border-subtle bg-card-surface p-6 lg:col-span-7">
            {!isFirebaseConfigured || firebaseInitError ? (
              <div className="space-y-4">
                <h2 className="font-display text-lg font-bold text-on-card-surface">
                  Configuração do Firebase Authentication Pendente
                </h2>
                <p className="text-sm text-text-secondary">
                  {firebaseInitError
                    ? 'As variáveis do Firebase foram informadas, mas ocorreu um erro ao inicializar o SDK:'
                    : 'Para autenticar usuários reais em produção sem dados mockados, defina as chaves públicas do Firebase Web SDK no ambiente (Vite / Vercel) antes do build:'}
                </p>
                {firebaseInitError ? (
                  <div className="rounded border border-danger/30 bg-danger-bg p-4 font-mono text-xs text-danger">
                    {firebaseInitError}
                  </div>
                ) : (
                  <div className="rounded border border-border-subtle bg-surface-subtle p-4 font-mono text-xs text-on-surface-subtle">
                    {missingFirebaseVars.map((v) => (
                      <div key={v}>{v}=...</div>
                    ))}
                  </div>
                )}
              </div>
            ) : !firebaseEmail ? (
              <form onSubmit={handleLoginSubmit} className="space-y-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-on-card-surface">
                    Entrar na Plataforma
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    Utilize seu e-mail corporativo cadastrado no clube.
                  </p>
                </div>

                {formError && (
                  <div className="rounded border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
                    {formError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-bold uppercase tracking-wide text-text-secondary"
                  >
                    E-mail
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="analista@clube.com.br"
                    className="mt-1.5 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold uppercase tracking-wide text-text-secondary"
                  >
                    Senha
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Sua senha de acesso"
                      className="w-full rounded border border-border-strong bg-card-surface px-3 py-2 pr-10 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-text-muted hover:text-on-card-surface"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="inline-flex w-full items-center justify-center gap-2 rounded bg-header-dark px-4 py-2.5 text-sm font-bold text-on-header-dark hover:bg-gray-800 disabled:opacity-60"
                >
                  {submittingMethod === 'email'
                    ? 'Validando credenciais...'
                    : 'Autenticar e Selecionar Clube'}
                  <ChevronRight className="h-4 w-4 text-gold-accent" />
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-border-subtle" />
                  <span className="mx-3 shrink-0 text-xs font-bold uppercase tracking-wider text-text-muted">
                    ou
                  </span>
                  <div className="flex-grow border-t border-border-subtle" />
                </div>

                <button
                  type="button"
                  onClick={() => void handleGoogleLogin()}
                  disabled={isAuthenticating}
                  className="inline-flex w-full items-center justify-center gap-2.5 rounded border border-border-strong bg-card-surface px-4 py-2.5 text-sm font-bold text-on-card-surface transition hover:bg-surface-subtle disabled:opacity-60"
                >
                  {submittingMethod === 'google' ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-border-strong border-t-header-dark" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                  )}
                  {submittingMethod === 'google'
                    ? 'Conectando com Google...'
                    : 'Entrar com Google'}
                </button>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wide text-success">
                      Sessão Firebase Verificada
                    </span>
                    <h2 className="font-display text-lg font-bold text-on-card-surface">
                      {authUser ? authUser.fullName : firebaseEmail}
                    </h2>
                    {authUser?.professionalRegister && (
                      <p className="text-xs text-text-muted">
                        Registro: {authUser.professionalRegister}
                      </p>
                    )}
                  </div>
                </div>

                {Boolean(authError) && <ErrorAlertCard error={authError} onRetry={onAuthenticated} />}

                {loadingSession ? (
                  <div className="space-y-3 py-4">
                    <div className="h-10 w-full rounded bg-surface-subtle" />
                    <div className="h-10 w-full rounded bg-surface-subtle" />
                  </div>
                ) : clubs.length === 0 ? (
                  <div className="rounded border border-border-strong bg-surface-subtle p-4 text-sm text-text-secondary">
                    Nenhum vínculo ativo (<span className="font-mono">user_club_memberships</span>)
                    encontrado para este usuário no PostgreSQL. Solicite à diretoria técnica a
                    liberação do seu acesso ao clube.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wide text-text-secondary">
                        1. Selecione o Clube
                      </label>
                      <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {clubs.map((club) => {
                          const isSelected = club.id === selectedClubId;
                          return (
                            <button
                              key={club.id}
                              type="button"
                              onClick={() => onSelectClub(club.id)}
                              className={`flex items-center justify-between rounded-md border p-3 text-left transition ${
                                isSelected
                                  ? 'border-header-dark bg-gold-soft/45'
                                  : 'border-border-subtle bg-card-surface hover:bg-surface-subtle'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-header-dark font-display text-xs font-bold text-gold-accent">
                                  {club.shortCode}
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-on-card-surface">
                                    {club.name}
                                  </p>
                                  <p className="text-xs text-text-muted">
                                    {[club.city, club.stateUf, club.country]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                </div>
                              </div>
                              <Building2 className="h-4 w-4 shrink-0 text-text-muted" />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedClubId && (
                      <div>
                        <label
                          htmlFor="gate-category"
                          className="block text-xs font-bold uppercase tracking-wide text-text-secondary"
                        >
                          2. Escopo de Categoria (opcional)
                        </label>
                        <select
                          id="gate-category"
                          value={selectedCategoryId ?? ''}
                          onChange={(e) => onSelectCategory(e.target.value || null)}
                          className="mt-1.5 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
                        >
                          <option value="">Todas as categorias autorizadas</option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name} · Temporada {cat.seasonLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {activeClubMemberships.length > 0 && (
                      <div className="rounded border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-xs text-text-secondary">
                        <span className="font-bold text-on-card-surface">Perfis ativos: </span>
                        {activeClubMemberships
                          .map(
                            (m) =>
                              `${ROLE_LABELS[m.role]}${
                                m.categoryName ? ` (${m.categoryName})` : ' (Geral)'
                              }`,
                          )
                          .join(' · ')}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!selectedClubId}
                      onClick={onEnterWorkspace}
                      className="inline-flex w-full items-center justify-center gap-2 rounded bg-header-dark px-4 py-2.5 text-sm font-bold text-on-header-dark hover:bg-gray-800 disabled:opacity-50"
                    >
                      Acessar Painel Power BI
                      <ChevronRight className="h-4 w-4 text-gold-accent" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
