import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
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

const firebaseConfig = {
  apiKey: normalizeEnvValue(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: normalizeEnvValue(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: normalizeEnvValue(import.meta.env.VITE_FIREBASE_PROJECT_ID),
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
  } catch (err) {
    firebaseApp = null;
    firebaseAuth = null;
    firebaseInitError =
      err instanceof Error
        ? err.message
        : 'Falha ao inicializar o Firebase Web SDK com as variáveis VITE_FIREBASE_*.';
  }
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  if (!firebaseAuth) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(firebaseAuth, callback);
}

export async function loginWithEmailPassword(email: string, password: string): Promise<User> {
  if (!firebaseAuth) {
    if (firebaseInitError) {
      throw new Error(`Erro na inicialização do Firebase: ${firebaseInitError}`);
    }
    throw new Error(
      `Firebase Web SDK não configurado. Defina as variáveis ${missingFirebaseVars.join(', ')} no ambiente (Vite/Vercel).`,
    );
  }
  const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
  return cred.user;
}

export async function logoutFirebase(): Promise<void> {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  if (!firebaseAuth?.currentUser) return null;
  return firebaseAuth.currentUser.getIdToken(forceRefresh);
}

export function translateFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha inválidos. Verifique suas credenciais corporativas.';
    case 'auth/invalid-email':
      return 'O endereço de e-mail informado não é válido.';
    case 'auth/user-disabled':
      return 'Esta conta foi desativada pela coordenação do clube.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas consecutivas. Aguarde alguns minutos antes de tentar novamente.';
    case 'auth/network-request-failed':
      return 'Falha de conexão com o Firebase Authentication. Verifique a rede.';
    default:
      return error instanceof Error
        ? error.message
        : 'Não foi possível autenticar via Firebase Authentication.';
  }
}
