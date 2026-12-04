import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';

function normalizeEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  let value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  if (value === 'undefined' || value === 'null') {
    return '';
  }
  return value;
}

const authDomain = normalizeEnvValue(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN);
const inferredProjectId = authDomain.endsWith('.firebaseapp.com')
  ? authDomain.slice(0, -'.firebaseapp.com'.length)
  : '';
const projectId =
  normalizeEnvValue(import.meta.env.VITE_FIREBASE_PROJECT_ID) ||
  normalizeEnvValue(import.meta.env.ID_DO_PROJETO_VITE_FIREBASE) ||
  inferredProjectId;
const storageBucket = normalizeEnvValue(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET);
const messagingSenderId = normalizeEnvValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID);

const firebaseConfig = {
  apiKey: normalizeEnvValue(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain,
  projectId,
  ...(storageBucket ? { storageBucket } : {}),
  ...(messagingSenderId ? { messagingSenderId } : {}),
  appId: normalizeEnvValue(import.meta.env.VITE_FIREBASE_APP_ID),
};

const PLACEHOLDER_TOKENS = new Set([
  '',
  'MY_PUBLIC_FIREBASE_WEB_API_KEY',
  'my-firebase-project-id.firebaseapp.com',
  'my-firebase-project-id',
  '1:000000000000:web:0000000000000000',
]);

function isMissingOrPlaceholder(value: string): boolean {
  if (!value || PLACEHOLDER_TOKENS.has(value)) return true;
  return value.startsWith('MY_') || value.startsWith('REPLACE_WITH_');
}

export const missingFirebaseVars: string[] = [];
if (isMissingOrPlaceholder(firebaseConfig.apiKey)) {
  missingFirebaseVars.push('VITE_FIREBASE_API_KEY');
}
if (isMissingOrPlaceholder(firebaseConfig.authDomain)) {
  missingFirebaseVars.push('VITE_FIREBASE_AUTH_DOMAIN');
}
if (isMissingOrPlaceholder(firebaseConfig.projectId)) {
  missingFirebaseVars.push('VITE_FIREBASE_PROJECT_ID');
}
if (isMissingOrPlaceholder(firebaseConfig.appId)) {
  missingFirebaseVars.push('VITE_FIREBASE_APP_ID');
}

export const isFirebaseConfigured = missingFirebaseVars.length === 0;

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
export let firebaseInitError: string | null = null;

if (isFirebaseConfigured) {
  try {
    firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    firebaseAuth = getAuth(firebaseApp);
    firebaseAuth.languageCode = 'pt-BR';
    void setPersistence(firebaseAuth, browserLocalPersistence).catch(() => undefined);
  } catch (err) {
    firebaseApp = null;
    firebaseAuth = null;
    firebaseInitError =
      err instanceof Error
        ? err.message
        : 'Falha ao inicializar o Firebase Web SDK com as variáveis VITE_FIREBASE_*.';
  }
}

function assertFirebaseAuth(): Auth {
  if (!firebaseAuth) {
    if (firebaseInitError) {
      throw new Error(`Erro na inicialização do Firebase: ${firebaseInitError}`);
    }
    throw new Error(
      `Firebase Web SDK não configurado. Defina as variáveis ${missingFirebaseVars.join(', ')} no ambiente (Vite/Vercel).`,
    );
  }
  return firebaseAuth;
}

export interface FirebaseUserSnapshot {
  uid: string;
  email: string;
  displayName: string | null;
  emailVerified: boolean;
  providerId: string | null;
}

export function extractFirebaseUserSnapshot(user: User | null): FirebaseUserSnapshot | null {
  if (!user) return null;
  const primaryProvider = user.providerData?.[0]?.providerId ?? null;
  return {
    uid: user.uid,
    email: user.email ?? user.displayName ?? user.uid,
    displayName: user.displayName ?? null,
    emailVerified: Boolean(user.emailVerified),
    providerId: primaryProvider,
  };
}

export function getCurrentFirebaseUserSnapshot(): FirebaseUserSnapshot | null {
  return extractFirebaseUserSnapshot(firebaseAuth?.currentUser ?? null);
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  if (!firebaseAuth) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(firebaseAuth, callback);
}

export async function loginWithEmailPassword(email: string, password: string): Promise<User> {
  const auth = assertFirebaseAuth();
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await cred.user.getIdToken(false);
  return cred.user;
}

export async function registerWithEmailPassword(
  email: string,
  password: string,
  fullName?: string,
): Promise<User> {
  const auth = assertFirebaseAuth();
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (fullName && fullName.trim().length >= 2) {
    await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => undefined);
    await cred.user.getIdToken(true).catch(() => undefined);
  }
  await sendEmailVerification(cred.user).catch(() => undefined);
  return cred.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = assertFirebaseAuth();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function sendVerificationEmailToCurrentUser(): Promise<boolean> {
  if (!firebaseAuth?.currentUser) return false;
  await sendEmailVerification(firebaseAuth.currentUser);
  return true;
}

export async function reloadCurrentFirebaseUser(): Promise<User | null> {
  if (!firebaseAuth?.currentUser) return null;
  await firebaseAuth.currentUser.reload();
  await firebaseAuth.currentUser.getIdToken(true);
  return firebaseAuth.currentUser;
}

export async function loginWithGooglePopup(): Promise<User> {
  const auth = assertFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  await cred.user.getIdToken(false);
  return cred.user;
}

export async function logoutFirebase(): Promise<void> {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}

let inFlightForcedTokenRefresh: Promise<string | null> | null = null;

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  const currentUser = firebaseAuth?.currentUser;
  if (!currentUser) return null;

  if (!forceRefresh) {
    return currentUser.getIdToken(false);
  }

  if (!inFlightForcedTokenRefresh) {
    inFlightForcedTokenRefresh = currentUser
      .getIdToken(true)
      .catch(() => null)
      .finally(() => {
        inFlightForcedTokenRefresh = null;
      });
  }
  return inFlightForcedTokenRefresh;
}

export function getFirebaseErrorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code?: string }).code)
    : '';
}

export function translateFirebaseAuthError(error: unknown): string {
  const code = getFirebaseErrorCode(error);

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha inválidos. Verifique suas credenciais ou recupere a senha.';
    case 'auth/email-already-in-use':
      return 'Este e-mail já possui conta no Firebase Authentication (por exemplo, via Google). Use o botão "Entrar com Google" abaixo ou a aba "Entrar".';
    case 'auth/weak-password':
      return 'A senha deve possuir no mínimo 6 caracteres.';
    case 'auth/invalid-email':
      return 'O endereço de e-mail informado não é válido.';
    case 'auth/missing-email':
      return 'Informe o endereço de e-mail para continuar.';
    case 'auth/user-disabled':
      return 'Esta conta foi desativada pela coordenação do clube.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas consecutivas. Aguarde alguns minutos antes de tentar novamente.';
    case 'auth/network-request-failed':
      return 'Falha de conexão com o Firebase Authentication. Verifique a internet.';
    case 'auth/popup-closed-by-user':
      return 'A janela de autenticação com o Google foi fechada antes da conclusão.';
    case 'auth/cancelled-popup-request':
      return 'Solicitação de login cancelada porque outra janela de autenticação foi aberta.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou o pop-up do Google. Autorize pop-ups para este site e tente novamente.';
    case 'auth/account-exists-with-different-credential':
      return 'Já existe uma conta cadastrada com este e-mail usando outro método de autenticação.';
    case 'auth/operation-not-allowed':
      return 'Login por e-mail/senha não está habilitado no Firebase. Entre com Google abaixo ou habilite o provedor E-mail/senha no Console do Firebase.';
    case 'auth/unauthorized-domain':
      return 'Este domínio não está listado nos domínios autorizados do Firebase Console.';
    case 'auth/user-token-expired':
    case 'auth/requires-recent-login':
      return 'Sua sessão expirou. Faça login novamente para continuar.';
    default:
      return error instanceof Error
        ? error.message
        : 'Não foi possível autenticar via Firebase Authentication.';
  }
}
