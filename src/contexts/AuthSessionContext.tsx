import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiRequest, type ApiContextHeaders } from '../lib/apiClient';
import {
  extractFirebaseUserSnapshot,
  getCurrentFirebaseUserSnapshot,
  loginWithEmailPassword,
  loginWithGooglePopup,
  logoutFirebase,
  registerWithEmailPassword,
  reloadCurrentFirebaseUser,
  sendPasswordReset,
  sendVerificationEmailToCurrentUser,
  subscribeAuthState,
  type FirebaseUserSnapshot,
} from '../lib/firebase';
import type {
  AuthenticatedUser,
  AuthSessionMeta,
  AuthSessionPayload,
  CategorySummary,
  ClubSummary,
  RbacRole,
} from '../types/api';

interface AuthSessionContextValue {
  authInitialized: boolean;
  firebaseUser: FirebaseUserSnapshot | null;
  authUser: AuthenticatedUser | null;
  clubs: ClubSummary[];
  sessionMeta: AuthSessionMeta | null;
  selectedClubId: string | null;
  categories: CategorySummary[];
  selectedCategoryId: string | null;
  workspaceEntered: boolean;
  sessionLoading: boolean;
  sessionError: unknown;
  apiContext: ApiContextHeaders;
  activeClub: ClubSummary | null;
  activeRoles: RbacRole[];
  canCreateAthlete: boolean;
  canDeleteAthlete: boolean;
  canManageAccess: boolean;
  setSelectedClubId: (clubId: string | null) => void;
  setSelectedCategoryId: (categoryId: string | null) => void;
  enterWorkspace: () => void;
  exitWorkspace: () => void;
  updateClubInState: (updatedClub: ClubSummary) => void;
  syncSession: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, fullName?: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<boolean>;
  refreshEmailVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [authInitialized, setAuthInitialized] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUserSnapshot | null>(null);

  const [authUser, setAuthUser] = useState<AuthenticatedUser | null>(null);
  const [clubs, setClubs] = useState<ClubSummary[]>([]);
  const [sessionMeta, setSessionMeta] = useState<AuthSessionMeta | null>(null);

  const [selectedClubId, setSelectedClubIdState] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [workspaceEntered, setWorkspaceEntered] = useState(false);

  const [sessionLoading, setSessionLoading] = useState(false);
  const [sessionError, setSessionError] = useState<unknown>(null);

  // Prevents onAuthStateChanged from racing ahead of updateProfile/getIdToken(true) during sign-up
  const holdAutoSyncRef = useRef(false);
  const syncSeqRef = useRef(0);

  const resetAuthenticatedState = useCallback(() => {
    syncSeqRef.current += 1;
    setAuthUser(null);
    setClubs([]);
    setSessionMeta(null);
    setSelectedClubIdState(null);
    setCategories([]);
    setSelectedCategoryId(null);
    setWorkspaceEntered(false);
    setSessionLoading(false);
    setSessionError(null);
  }, []);

  const syncSession = useCallback(async () => {
    const currentSnapshot = getCurrentFirebaseUserSnapshot();
    if (!currentSnapshot) return;

    setFirebaseUser(currentSnapshot);
    const seq = ++syncSeqRef.current;
    setSessionLoading(true);
    setSessionError(null);

    try {
      const res = await apiRequest<{ data: AuthSessionPayload }>('/auth/session', {
        method: 'POST',
      });
      if (seq !== syncSeqRef.current) return;

      const sessionData = res?.data;
      if (!sessionData?.user) {
        throw new Error('Resposta de sessão inválida retornada pela API.');
      }
      const nextClubs = Array.isArray(sessionData.clubs) ? sessionData.clubs : [];
      const nextMemberships = Array.isArray(sessionData.user.memberships)
        ? sessionData.user.memberships
        : [];

      setAuthUser({
        ...sessionData.user,
        memberships: nextMemberships,
      });
      setClubs(nextClubs);
      setSessionMeta(sessionData.session ?? null);
      setSelectedClubIdState((prev) => {
        if (prev && nextClubs.some((c) => c.id === prev)) return prev;
        return nextClubs[0]?.id ?? null;
      });
    } catch (err) {
      if (seq !== syncSeqRef.current) return;
      setSessionError(err);
    } finally {
      if (seq === syncSeqRef.current) {
        setSessionLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      const snapshot = extractFirebaseUserSnapshot(user);
      setFirebaseUser(snapshot);
      setAuthInitialized(true);

      if (!snapshot) {
        resetAuthenticatedState();
        return;
      }

      if (!holdAutoSyncRef.current) {
        void syncSession();
      }
    });
    return unsub;
  }, [resetAuthenticatedState, syncSession]);

  // Load categories when selected club changes
  useEffect(() => {
    if (!firebaseUser || !selectedClubId) {
      setCategories([]);
      return;
    }
    let active = true;
    apiRequest<{ data: CategorySummary[] }>(`/clubs/${selectedClubId}/categories`, {
      context: { clubId: selectedClubId },
    })
      .then((res) => {
        if (active) setCategories(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser, selectedClubId]);

  const setSelectedClubId = useCallback((clubId: string | null) => {
    setSelectedClubIdState(clubId);
    setSelectedCategoryId(null);
  }, []);

  const updateClubInState = useCallback((updatedClub: ClubSummary) => {
    setClubs((prev) => prev.map((c) => (c.id === updatedClub.id ? updatedClub : c)));
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      holdAutoSyncRef.current = true;
      try {
        const user = await loginWithEmailPassword(email, password);
        setFirebaseUser(extractFirebaseUserSnapshot(user));
        await syncSession();
      } finally {
        holdAutoSyncRef.current = false;
      }
    },
    [syncSession],
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string, fullName?: string) => {
      holdAutoSyncRef.current = true;
      try {
        const user = await registerWithEmailPassword(email, password, fullName);
        setFirebaseUser(extractFirebaseUserSnapshot(user));
        await syncSession();
      } finally {
        holdAutoSyncRef.current = false;
      }
    },
    [syncSession],
  );

  const loginWithGoogle = useCallback(async () => {
    holdAutoSyncRef.current = true;
    try {
      const user = await loginWithGooglePopup();
      setFirebaseUser(extractFirebaseUserSnapshot(user));
      await syncSession();
    } finally {
      holdAutoSyncRef.current = false;
    }
  }, [syncSession]);

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordReset(email);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    return sendVerificationEmailToCurrentUser();
  }, []);

  const refreshEmailVerification = useCallback(async () => {
    const updatedUser = await reloadCurrentFirebaseUser();
    const snapshot = extractFirebaseUserSnapshot(updatedUser);
    setFirebaseUser(snapshot);
    if (snapshot?.emailVerified) {
      await syncSession();
      return true;
    }
    return false;
  }, [syncSession]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
    } finally {
      await logoutFirebase();
      resetAuthenticatedState();
    }
  }, [resetAuthenticatedState]);

  const apiContext: ApiContextHeaders = useMemo(
    () => ({
      clubId: selectedClubId,
      categoryId: selectedCategoryId,
    }),
    [selectedClubId, selectedCategoryId],
  );

  const activeClub = useMemo(
    () => clubs.find((c) => c.id === selectedClubId) ?? null,
    [clubs, selectedClubId],
  );

  const activeRoles: RbacRole[] = useMemo(() => {
    if (!authUser || !selectedClubId) return [];
    const memberships = Array.isArray(authUser.memberships) ? authUser.memberships : [];
    const matched = memberships.filter(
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
  const canDeleteAthlete = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor'].includes(r),
  );
  const canManageAccess = activeRoles.some((r) =>
    ['coordenador_tecnico', 'diretor'].includes(r),
  );

  const value = useMemo<AuthSessionContextValue>(
    () => ({
      authInitialized,
      firebaseUser,
      authUser,
      clubs,
      sessionMeta,
      selectedClubId,
      categories,
      selectedCategoryId,
      workspaceEntered,
      sessionLoading,
      sessionError,
      apiContext,
      activeClub,
      activeRoles,
      canCreateAthlete,
      canDeleteAthlete,
      canManageAccess,
      setSelectedClubId,
      setSelectedCategoryId,
      enterWorkspace: () => setWorkspaceEntered(true),
      exitWorkspace: () => setWorkspaceEntered(false),
      updateClubInState,
      syncSession,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      requestPasswordReset,
      resendVerificationEmail,
      refreshEmailVerification,
      logout,
    }),
    [
      authInitialized,
      firebaseUser,
      authUser,
      clubs,
      sessionMeta,
      selectedClubId,
      categories,
      selectedCategoryId,
      workspaceEntered,
      sessionLoading,
      sessionError,
      apiContext,
      activeClub,
      activeRoles,
      canCreateAthlete,
      canDeleteAthlete,
      canManageAccess,
      setSelectedClubId,
      updateClubInState,
      syncSession,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      requestPasswordReset,
      resendVerificationEmail,
      refreshEmailVerification,
      logout,
    ],
  );

  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>;
}

export function useAuthSession(): AuthSessionContextValue {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession deve ser utilizado dentro de AuthSessionProvider.');
  }
  return ctx;
}
