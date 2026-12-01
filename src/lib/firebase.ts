import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};

const PLACEHOLDER_TOKENS = new Set([
  '',
  'MY_PUBLIC_FIREBASE_WEB_API_KEY',
  'my-firebase-project-id.firebaseapp.com',
  'my-firebase-project-id',
  '1:000000000000:web:0000000000000000',
]);

export const missingFirebaseVars: string[] = [];
if (PLACEHOLDER_TOKENS.has(firebaseConfig.apiKey)) {
  missingFirebaseVars.push('VITE_FIREBASE_API_KEY');
}
if (PLACEHOLDER_TOKENS.has(firebaseConfig.authDomain)) {
  missingFirebaseVars.push('VITE_FIREBASE_AUTH_DOMAIN');
}
if (PLACEHOLDER_TOKENS.has(firebaseConfig.projectId)) {
  missingFirebaseVars.push('VITE_FIREBASE_PROJECT_ID');
}
if (PLACEHOLDER_TOKENS.has(firebaseConfig.appId)) {
  missingFirebaseVars.push('VITE_FIREBASE_APP_ID');
}

export const isFirebaseConfigured = missingFirebaseVars.length === 0;

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;

if (isFirebaseConfigured) {
  firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);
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
    throw new Error(
      `Firebase Web SDK não configurado. Defina as variáveis ${missingFirebaseVars.join(', ')} no arquivo .env.`,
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
