"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  SESSION_STORAGE_KEY,
  clearStoredSession,
  loadStoredSession,
  magaliftApi,
  registerUnauthorizedListener,
  saveStoredSession,
} from "@/lib/api";
import type { LoginRequest, Role, UsuarioSessao } from "@/types/magalift";

interface AuthContextValue {
  session: UsuarioSessao | null;
  isHydrated: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<UsuarioSessao>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getHomeRouteForRole(role: Role): string {
  return role === "OPERADOR_EMPILHADEIRA" ? "/operador" : "/movimentador";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<UsuarioSessao | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  const logout = useCallback(() => {
    clearStoredSession();
    setSession(null);
    router.replace("/login");
  }, [router]);

  useEffect(() => {
    const stored = loadStoredSession();
    setSession(stored);
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    registerUnauthorizedListener(() => {
      clearStoredSession();
      setSession(null);
      router.replace("/login");
    });

    return () => {
      registerUnauthorizedListener(null);
    };
  }, [router]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key !== SESSION_STORAGE_KEY) {
        return;
      }
      setSession(loadStoredSession());
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const login = useCallback(
    async (credentials: LoginRequest): Promise<UsuarioSessao> => {
      const response = await magaliftApi.login({
        matricula: credentials.matricula.trim(),
        senha: credentials.senha,
      });

      const novaSessao: UsuarioSessao = {
        usuarioId: response.usuarioId,
        matricula: response.matricula,
        nome: response.nome,
        role: response.role,
        token: response.token,
        expiraEm: Date.now() + response.expiraEmSegundos * 1000,
      };

      saveStoredSession(novaSessao);
      setSession(novaSessao);
      router.replace(getHomeRouteForRole(novaSessao.role));
      return novaSessao;
    },
    [router]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isHydrated,
      isAuthenticated: Boolean(session?.token),
      login,
      logout,
    }),
    [session, isHydrated, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de um AuthProvider.");
  }
  return ctx;
}

export function useRequireAuth(expectedRole?: Role): {
  session: UsuarioSessao | null;
  isAuthorized: boolean;
  isChecking: boolean;
} {
  const router = useRouter();
  const { session, isHydrated } = useAuth();

  const isAuthorized = Boolean(
    isHydrated &&
      session &&
      (!expectedRole || session.role === expectedRole)
  );

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (!session) {
      router.replace("/login");
      return;
    }

    if (expectedRole && session.role !== expectedRole) {
      router.replace(getHomeRouteForRole(session.role));
    }
  }, [isHydrated, session, expectedRole, router]);

  return {
    session: isAuthorized ? session : null,
    isAuthorized,
    isChecking: !isHydrated || !isAuthorized,
  };
}
