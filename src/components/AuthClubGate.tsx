import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MailCheck,
  Palette,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { useAuthSession } from '../contexts/AuthSessionContext';
import { ApiError, apiRequest } from '../lib/apiClient';
import {
  firebaseInitError,
  getFirebaseErrorCode,
  isFirebaseConfigured,
  missingFirebaseVars,
  translateFirebaseAuthError,
} from '../lib/firebase';
import { formatCategoryOptionLabel, ROLE_LABELS } from '../lib/formatters';
import { prepareCompressedImageUpload } from '../lib/imageUpload';
import type { ClubSummary } from '../types/api';
import { ClubsManagementSubPage } from './ClubsManagementSubPage';
import { ClubLogoBadge } from './ScoutVisualPrimitives';
import { ErrorAlertCard } from './StateFeedback';
import { ThemeCustomizerModal } from './ThemeCustomizerModal';

type AuthFormMode = 'login' | 'register' | 'reset';

export function AuthClubGate() {
  const {
    firebaseUser,
    authUser,
    clubs,
    sessionMeta,
    selectedClubId,
    categories,
    selectedCategoryId,
    sessionError,
    sessionLoading,
    setSelectedClubId,
    setSelectedCategoryId,
    enterWorkspace,
    syncSession,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    requestPasswordReset,
    resendVerificationEmail,
    refreshEmailVerification,
    logout,
  } = useAuthSession();

  const [authMode, setAuthMode] = useState<AuthFormMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submittingMethod, setSubmittingMethod] = useState<'email' | 'google' | 'reset' | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);

  // Onboarding: create club as director when user has 0 active memberships
  const [showCreateClub, setShowCreateClub] = useState(false);
  const [clubName, setClubName] = useState('');
  const [clubShortCode, setClubShortCode] = useState('');
  const [clubCity, setClubCity] = useState('');
  const [clubStateUf, setClubStateUf] = useState('');
  const [clubLogoDataUrl, setClubLogoDataUrl] = useState<string | null>(null);
  const [creatingClub, setCreatingClub] = useState(false);
  const [createClubError, setCreateClubError] = useState<unknown>(null);

  const [verificationSent, setVerificationSent] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);
  const [verificationStatusNotice, setVerificationStatusNotice] = useState<string | null>(null);
  const [themeModalOpen, setThemeModalOpen] = useState(false);

  // Dedicated Club Management Sub-Page for Diretor & Coordenador Técnico
  const [showClubsManagerPage, setShowClubsManagerPage] = useState(false);

  const isAuthenticating = submittingMethod !== null;

  function switchAuthMode(nextMode: AuthFormMode) {
    setAuthMode(nextMode);
    setFormError(null);
    setFormErrorCode(null);
    setResetSuccessMessage(null);
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    if (isAuthenticating) return;
    setFormError(null);
    setFormErrorCode(null);
    setResetSuccessMessage(null);

    if (authMode === 'reset') {
      if (!email.trim()) {
        setFormError('Informe seu e-mail para enviar o link de redefinição de senha.');
        return;
      }
      setSubmittingMethod('reset');
      try {
        await requestPasswordReset(email);
        setResetSuccessMessage(
          `Link de redefinição enviado para ${email.trim()}. Verifique sua caixa de entrada ou spam.`,
        );
      } catch (err) {
        setFormErrorCode(getFirebaseErrorCode(err) || null);
        setFormError(translateFirebaseAuthError(err));
      } finally {
        setSubmittingMethod(null);
      }
      return;
    }

    if (!email.trim() || !password) {
      setFormError('Informe o e-mail institucional e a senha.');
      return;
    }
    if (authMode === 'register' && password.length < 6) {
      setFormError('A senha deve possuir no mínimo 6 caracteres.');
      return;
    }

    setSubmittingMethod('email');
    try {
      if (authMode === 'register') {
        await registerWithEmail(email, password, fullName.trim() || undefined);
      } else {
        await loginWithEmail(email, password);
      }
    } catch (err) {
      setFormErrorCode(getFirebaseErrorCode(err) || null);
      setFormError(translateFirebaseAuthError(err));
    } finally {
      setSubmittingMethod(null);
    }
  }

  async function handleGoogleLogin() {
    if (isAuthenticating) return;
    setFormError(null);
    setFormErrorCode(null);
    setResetSuccessMessage(null);
    setSubmittingMethod('google');
    try {
      await loginWithGoogle();
    } catch (err) {
      setFormErrorCode(getFirebaseErrorCode(err) || null);
      setFormError(translateFirebaseAuthError(err));
    } finally {
      setSubmittingMethod(null);
    }
  }

  async function handleSelectClubLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCreateClubError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file, { maxDimension: 320 });
      setClubLogoDataUrl(prepared.dataUrl);
    } catch (err) {
      setCreateClubError(err);
    }
  }

  async function handleCreateClub(e: FormEvent) {
    e.preventDefault();
    if (creatingClub) return;
    setCreatingClub(true);
    setCreateClubError(null);
    try {
      await apiRequest<{ data: ClubSummary }>('/onboarding/clubs', {
        method: 'POST',
        body: {
          name: clubName.trim(),
          shortCode: clubShortCode.trim().toUpperCase(),
          country: 'Brasil',
          city: clubCity.trim() || null,
          stateUf: clubStateUf.trim().toUpperCase() || null,
          logoStorageKey: clubLogoDataUrl || null,
        },
      });
      setClubName('');
      setClubShortCode('');
      setClubCity('');
      setClubStateUf('');
      setClubLogoDataUrl(null);
      setShowCreateClub(false);
      await syncSession();
    } catch (err) {
      setCreateClubError(err);
    } finally {
      setCreatingClub(false);
    }
  }

  async function handleResendVerification() {
    if (sendingVerification) return;
    setSendingVerification(true);
    setVerificationStatusNotice(null);
    try {
      await resendVerificationEmail();
      setVerificationSent(true);
    } finally {
      setSendingVerification(false);
    }
  }

  async function handleRefreshVerification() {
    if (checkingVerification) return;
    setCheckingVerification(true);
    setVerificationStatusNotice(null);
    try {
      const verified = await refreshEmailVerification();
      if (!verified) {
        setVerificationStatusNotice(
          'O e-mail ainda consta como não verificado no Firebase. Confirme o link na sua caixa de entrada (ou Spam) e tente novamente.',
        );
      }
    } finally {
      setCheckingVerification(false);
    }
  }

  const activeClubMemberships =
    authUser && selectedClubId
      ? authUser.memberships.filter((m) => m.clubId === selectedClubId && m.isActive)
      : [];

  const canCreateClub = Boolean(
    authUser?.memberships.some(
      (m) => m.isActive && (m.role === 'diretor' || m.role === 'coordenador_tecnico'),
    ),
  );

  function canManageClubById(clubId: string): boolean {
    return Boolean(
      authUser?.memberships.some(
        (m) =>
          m.clubId === clubId &&
          m.isActive &&
          (m.role === 'diretor' || m.role === 'coordenador_tecnico'),
      ),
    );
  }

  const selectedClub = clubs.find((c) => c.id === selectedClubId) ?? clubs[0] ?? null;

  const isClubsSubPageActive = Boolean(
    isFirebaseConfigured &&
      !firebaseInitError &&
      firebaseUser &&
      !sessionLoading &&
      !sessionError &&
      clubs.length > 0 &&
      showClubsManagerPage,
  );

  const firebaseEmailVerified = sessionMeta?.emailVerified ?? firebaseUser?.emailVerified ?? true;
  const hasSessionLookupError = Boolean(sessionError);
  const isAuthUnauthorized = sessionError instanceof ApiError && sessionError.status === 401;
  const isBackendUnavailable =
    sessionError instanceof ApiError &&
    (sessionError.status === 404 || sessionError.status >= 500 || sessionError.status === 0);
  const canSuggestGoogleFallback =
    formErrorCode === 'auth/operation-not-allowed' ||
    formErrorCode === 'auth/email-already-in-use' ||
    formErrorCode === 'auth/account-exists-with-different-credential';

  return (
    <div className="min-h-screen bg-canvas-bg">
      <header className="border-b-4 border-header-accent bg-header-bg text-on-header-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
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
              <p className="text-xs text-header-muted">
                Plataforma Integrada de Performance, Maturação &amp; Medicina Esportiva
              </p>
            </div>
          </div>

          {firebaseUser && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setThemeModalOpen(true)}
                title="Personalizar cores do layout"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-header-border px-3 py-1.5 text-xs font-bold text-on-header-bg hover:bg-header-hover"
              >
                <Palette className="h-3.5 w-3.5 text-header-accent" />
                Personalizar Cores
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-header-border px-3 py-1.5 text-xs font-bold text-on-header-bg hover:bg-header-hover"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair ({firebaseUser.email})
              </button>
            </div>
          )}
        </div>
      </header>

      <main
        className={
          isClubsSubPageActive
            ? 'mx-auto max-w-6xl px-4 py-8 sm:px-6'
            : 'mx-auto max-w-xl px-4 py-10 sm:px-6'
        }
      >
        {isClubsSubPageActive ? (
          <ClubsManagementSubPage
            clubs={clubs}
            initialClubId={selectedClubId}
            initialMode="edit"
            canCreateClub={canCreateClub}
            canManageClubId={canManageClubById}
            backLabel="Voltar à Seleção de Clube"
            onBack={() => setShowClubsManagerPage(false)}
            onSelectClub={(clubId) => {
              setSelectedClubId(clubId);
              setShowClubsManagerPage(false);
            }}
            onCreated={async (created) => {
              await syncSession();
              setSelectedClubId(created.id);
            }}
            onUpdated={async () => {
              await syncSession();
            }}
            onDeleted={async () => {
              await syncSession();
            }}
          />
        ) : (
          <section className="rounded-md border border-border-subtle bg-card-surface p-6">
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
          ) : !firebaseUser ? (
            <form onSubmit={handleEmailSubmit} className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-on-card-surface">
                    {authMode === 'login'
                      ? 'Entrar na Plataforma'
                      : authMode === 'register'
                        ? 'Criar Conta de Acesso'
                        : 'Redefinir Senha'}
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    {authMode === 'login'
                      ? 'Utilize seu e-mail cadastrado ou entre com sua conta Google.'
                      : authMode === 'register'
                        ? 'Cadastre seu acesso com e-mail e senha para receber convites do clube.'
                        : 'Enviaremos um link seguro do Firebase para redefinir sua senha.'}
                  </p>
                </div>
                <div className="inline-flex shrink-0 rounded border border-border-subtle bg-surface-subtle p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => switchAuthMode('login')}
                    className={`whitespace-nowrap rounded px-2.5 py-1 transition ${
                      authMode === 'login'
                        ? 'bg-header-dark text-white'
                        : 'text-text-secondary hover:text-on-card-surface'
                    }`}
                  >
                    Entrar
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAuthMode('register')}
                    className={`whitespace-nowrap rounded px-2.5 py-1 transition ${
                      authMode === 'register'
                        ? 'bg-header-dark text-white'
                        : 'text-text-secondary hover:text-on-card-surface'
                    }`}
                  >
                    Criar Conta
                  </button>
                </div>
              </div>

              {formError && (
                <div className="space-y-2 rounded border border-danger/30 bg-danger-bg px-3.5 py-2.5 text-sm text-danger">
                  <p>{formError}</p>
                  {canSuggestGoogleFallback && (
                    <button
                      type="button"
                      disabled={isAuthenticating}
                      onClick={() => void handleGoogleLogin()}
                      className="inline-flex items-center gap-1.5 rounded border border-danger/30 bg-card-surface px-2.5 py-1 text-xs font-bold text-on-card-surface hover:bg-surface-subtle disabled:opacity-60"
                    >
                      Usar Entrar com Google agora
                    </button>
                  )}
                </div>
              )}

              {resetSuccessMessage && (
                <div className="rounded border border-success/40 bg-success-bg px-3.5 py-2.5 text-sm text-success">
                  {resetSuccessMessage}
                </div>
              )}

              {authMode === 'register' && (
                <div>
                  <label
                    htmlFor="register-fullname"
                    className="block text-xs font-bold uppercase tracking-wide text-text-secondary"
                  >
                    Nome Completo
                  </label>
                  <input
                    id="register-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Seu nome completo"
                    className="mt-1.5 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
                  />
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

              {authMode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-bold uppercase tracking-wide text-text-secondary"
                    >
                      Senha
                    </label>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchAuthMode('reset')}
                        className="text-xs font-bold text-text-secondary underline-offset-2 hover:text-on-card-surface hover:underline"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                      required
                      minLength={authMode === 'register' ? 6 : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        authMode === 'register' ? 'Mínimo 6 caracteres' : 'Sua senha de acesso'
                      }
                      className="w-full rounded border border-border-strong bg-card-surface px-3 py-2 pr-10 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-text-muted hover:text-on-card-surface"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isAuthenticating}
                className="inline-flex w-full items-center justify-center gap-2 rounded bg-header-dark px-4 py-2.5 text-sm font-bold text-on-header-dark hover:bg-gray-800 disabled:opacity-60"
              >
                {authMode === 'reset' ? (
                  <>
                    <KeyRound className="h-4 w-4 text-gold-accent" />
                    {submittingMethod === 'reset'
                      ? 'Enviando e-mail de recuperação...'
                      : 'Enviar Link de Redefinição'}
                  </>
                ) : (
                  <>
                    {submittingMethod === 'email'
                      ? authMode === 'register'
                        ? 'Criando conta...'
                        : 'Validando credenciais...'
                      : authMode === 'register'
                        ? 'Criar Conta e Acessar Clube'
                        : 'Autenticar e Selecionar Clube'}
                    <ChevronRight className="h-4 w-4 text-gold-accent" />
                  </>
                )}
              </button>

              {authMode === 'reset' && (
                <button
                  type="button"
                  onClick={() => switchAuthMode('login')}
                  className="w-full text-center text-xs font-bold text-text-secondary hover:text-on-card-surface"
                >
                  Voltar para tela de login
                </button>
              )}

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
                {submittingMethod === 'google' ? 'Conectando com Google...' : 'Entrar com Google'}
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
                    {authUser ? authUser.fullName : (firebaseUser.displayName || firebaseUser.email)}
                  </h2>
                  <p className="text-xs text-text-muted">
                    {authUser ? authUser.email : firebaseUser.email}
                    {authUser?.professionalRegister
                      ? ` · Registro: ${authUser.professionalRegister}`
                      : ''}
                  </p>
                </div>
              </div>

              {Boolean(sessionError) && (
                <ErrorAlertCard error={sessionError} onRetry={() => void syncSession()} />
              )}

              {sessionLoading ? (
                <div className="space-y-3 py-4">
                  <div className="h-10 w-full rounded bg-surface-subtle" />
                  <div className="h-10 w-full rounded bg-surface-subtle" />
                </div>
              ) : hasSessionLookupError ? (
                <div className="space-y-3 rounded border border-border-strong bg-surface-subtle p-4 text-sm text-text-secondary">
                  {isAuthUnauthorized ? (
                    <>
                      <p>
                        Seu token Firebase expirou, foi revogado ou pertence a outro projeto. Clique
                        em <strong>Tentar novamente</strong> para renovar o token ou faça login
                        novamente.
                      </p>
                      <button
                        type="button"
                        onClick={() => void logout()}
                        className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Entrar novamente
                      </button>
                    </>
                  ) : isBackendUnavailable ? (
                    <p>
                      A API <span className="font-mono">/api/v1</span> não respondeu corretamente
                      para sincronizar seu perfil e vínculos no PostgreSQL. Verifique as variáveis
                      de ambiente (<span className="font-mono">DATABASE_URL</span> e{' '}
                      <span className="font-mono">FIREBASE_PROJECT_ID</span>) e a função serverless{' '}
                      <span className="font-mono">/api/*</span>, depois clique em{' '}
                      <strong>Tentar novamente</strong>.
                    </p>
                  ) : (
                    <p>
                      Não foi possível validar sua sessão no servidor neste momento. Clique em{' '}
                      <strong>Tentar novamente</strong>.
                    </p>
                  )}
                </div>
              ) : clubs.length === 0 ? (
                <div className="space-y-4">
                  {!firebaseEmailVerified && (
                    <div className="rounded border border-warning/40 bg-warning-bg p-3.5 text-xs text-on-warning-bg">
                      <p className="font-bold">
                        {sessionMeta && sessionMeta.pendingInvitationsAwaitingVerification > 0
                          ? `Você possui ${sessionMeta.pendingInvitationsAwaitingVerification} convite(s) pendente(s) aguardando verificação de e-mail`
                          : 'E-mail aguardando verificação'}
                      </p>
                      <p className="mt-1">
                        Para vincular automaticamente convites feitos pela diretoria para{' '}
                        <span className="font-mono">{firebaseUser.email}</span>, entre com o{' '}
                        <strong>Google</strong> ou confirme seu e-mail pelo link enviado.
                      </p>
                      {verificationStatusNotice && (
                        <p className="mt-1.5 font-medium">{verificationStatusNotice}</p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={checkingVerification}
                          onClick={() => void handleRefreshVerification()}
                          className="inline-flex items-center gap-1.5 rounded bg-header-dark px-2.5 py-1 font-bold text-white hover:bg-gray-800 disabled:opacity-60"
                        >
                          {checkingVerification
                            ? 'Verificando...'
                            : 'Já verifiquei meu e-mail — Atualizar'}
                        </button>
                        <button
                          type="button"
                          disabled={sendingVerification || verificationSent}
                          onClick={() => void handleResendVerification()}
                          className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-2.5 py-1 font-bold text-on-card-surface hover:bg-surface-subtle disabled:opacity-60"
                        >
                          <MailCheck className="h-3.5 w-3.5" />
                          {verificationSent
                            ? 'E-mail de verificação enviado!'
                            : sendingVerification
                              ? 'Enviando...'
                              : 'Reenviar e-mail de verificação'}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="rounded border border-border-strong bg-surface-subtle p-4 text-sm text-text-secondary">
                    Nenhum vínculo ativo (<span className="font-mono">user_club_memberships</span>)
                    encontrado para <span className="font-mono">{firebaseUser.email}</span> no
                    PostgreSQL. Caso faça parte de um clube já existente, solicite à diretoria
                    técnica que libere o seu e-mail em <strong>Liberar Acessos</strong>.
                  </div>

                  {!showCreateClub ? (
                    <button
                      type="button"
                      onClick={() => setShowCreateClub(true)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded border border-border-strong bg-card-surface px-4 py-2.5 text-sm font-bold text-on-card-surface hover:bg-surface-subtle"
                    >
                      <Plus className="h-4 w-4 text-gold-accent" />
                      Cadastrar Novo Clube como Diretor
                    </button>
                  ) : (
                    <form
                      onSubmit={handleCreateClub}
                      className="space-y-3 rounded-md border border-border-strong bg-surface-subtle p-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-sm font-bold text-on-card-surface">
                          Novo Clube — Onboarding Diretoria
                        </h3>
                        <button
                          type="button"
                          onClick={() => setShowCreateClub(false)}
                          className="text-xs font-bold text-text-muted hover:text-on-card-surface"
                        >
                          Cancelar
                        </button>
                      </div>

                      {Boolean(createClubError) && <ErrorAlertCard error={createClubError} />}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-bold text-text-secondary">
                            Nome do Clube *
                          </label>
                          <input
                            type="text"
                            required
                            minLength={2}
                            value={clubName}
                            onChange={(e) => setClubName(e.target.value)}
                            placeholder="Ex.: 5Play Academy FC"
                            className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-text-secondary">
                            Sigla *
                          </label>
                          <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={12}
                            value={clubShortCode}
                            onChange={(e) => setClubShortCode(e.target.value.toUpperCase())}
                            placeholder="5PLAY"
                            className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm uppercase"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-bold text-text-secondary">
                            Cidade
                          </label>
                          <input
                            type="text"
                            value={clubCity}
                            onChange={(e) => setClubCity(e.target.value)}
                            placeholder="São Paulo"
                            className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-text-secondary">UF</label>
                          <input
                            type="text"
                            maxLength={4}
                            value={clubStateUf}
                            onChange={(e) => setClubStateUf(e.target.value.toUpperCase())}
                            placeholder="SP"
                            className="mt-1 w-full rounded border border-border-strong bg-card-surface px-3 py-2 font-mono text-sm uppercase"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-xs font-bold text-text-secondary">
                            Escudo / Logotipo do Clube (opcional)
                          </label>
                          <div className="mt-1.5 flex flex-wrap items-center gap-3">
                            <ClubLogoBadge
                              logoStorageKey={clubLogoDataUrl}
                              shortCode={clubShortCode || '5PLAY'}
                              name={clubName || 'Novo Clube'}
                              size="md"
                            />
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-border-strong bg-card-surface px-3 py-1.5 text-xs font-bold text-on-card-surface hover:bg-surface-subtle">
                              <Camera className="h-3.5 w-3.5 text-header-dark" />
                              Escolher Imagem
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleSelectClubLogo}
                                className="hidden"
                              />
                            </label>
                            {clubLogoDataUrl && (
                              <button
                                type="button"
                                onClick={() => setClubLogoDataUrl(null)}
                                className="inline-flex items-center gap-1 rounded border border-border-strong px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-surface-subtle"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remover
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={creatingClub}
                        className="inline-flex w-full items-center justify-center gap-2 rounded bg-header-dark px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                      >
                        {creatingClub ? 'Criando clube...' : 'Criar Clube e Assumir Diretoria'}
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {sessionMeta && sessionMeta.newlyClaimedInvitations > 0 && (
                    <div className="rounded border border-success/40 bg-success-bg px-3.5 py-2.5 text-xs font-bold text-success">
                      Acesso liberado automaticamente para {sessionMeta.newlyClaimedInvitations}{' '}
                      convite(s) pendente(s) vinculado(s) ao seu e-mail.
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="gate-club"
                        className="block text-xs font-bold uppercase tracking-wide text-text-secondary"
                      >
                        1. Selecione o Clube ({clubs.length})
                      </label>
                      {canCreateClub && (
                        <button
                          type="button"
                          onClick={() => setShowClubsManagerPage(true)}
                          className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-card-surface px-2.5 py-1 text-xs font-bold text-on-card-surface hover:bg-surface-subtle"
                        >
                          <Settings2 className="h-3.5 w-3.5 text-header-dark" />
                          Gerenciar Clubes
                        </button>
                      )}
                    </div>

                    {clubs.length > 1 && (
                      <select
                        id="gate-club"
                        value={selectedClub?.id ?? ''}
                        onChange={(e) => setSelectedClubId(e.target.value || null)}
                        className="mt-2 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
                      >
                        {clubs.map((club) => (
                          <option key={club.id} value={club.id}>
                            {club.name} ({club.shortCode})
                            {club.city
                              ? ` · ${club.city}${club.stateUf ? `/${club.stateUf}` : ''}`
                              : ''}
                          </option>
                        ))}
                      </select>
                    )}

                    {selectedClub && (
                      <div className="mt-2 flex items-center justify-between gap-2.5 rounded-md border border-header-dark bg-gold-soft/45 p-2.5">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <ClubLogoBadge
                            logoStorageKey={selectedClub.logoStorageKey}
                            shortCode={selectedClub.shortCode}
                            name={selectedClub.name}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-bold text-on-card-surface">
                                {selectedClub.name}
                              </p>
                              {selectedClub.isSaf && (
                                <span className="shrink-0 rounded bg-pitch-turf px-1 py-0.5 text-[9px] font-bold text-white">
                                  SAF
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-text-muted">
                              {[
                                selectedClub.competitionSeries,
                                selectedClub.city,
                                selectedClub.stateUf,
                                selectedClub.country,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>
                        <Check className="h-4 w-4 shrink-0 text-header-dark" />
                      </div>
                    )}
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
                        onChange={(e) => setSelectedCategoryId(e.target.value || null)}
                        className="mt-1.5 w-full rounded border border-border-strong bg-card-surface px-3 py-2 text-sm text-on-card-surface focus:border-header-dark focus:outline-none"
                      >
                        <option value="">Todas as categorias autorizadas</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {formatCategoryOptionLabel(cat)} · Temporada {cat.seasonLabel}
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
                    onClick={enterWorkspace}
                    className="inline-flex w-full items-center justify-center gap-2 rounded bg-header-dark px-4 py-2.5 text-sm font-bold text-on-header-dark hover:opacity-90 disabled:opacity-50"
                  >
                    Acessar Painel Power BI
                    <ChevronRight className="h-4 w-4 text-gold-accent" />
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
        )}
      </main>

      <ThemeCustomizerModal
        open={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
      />
    </div>
  );
}
