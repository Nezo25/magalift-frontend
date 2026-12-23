import type {
  AlterarStatusOperadorRequest,
  CriarSolicitacaoRequest,
  LoginRequest,
  LoginResponse,
  OperadorStatusResponse,
  ProblemDetail,
  SolicitacaoResponse,
  StatusGeralOperadoresResponse,
  UsuarioSessao,
} from "@/types/magalift";

export const SESSION_STORAGE_KEY = "magalift.session.v1";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080"
).replace(/\/$/, "");

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    message: string,
    code = "ERRO_API",
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isConflict(): boolean {
    return this.status === 409;
  }
}

type UnauthorizedListener = () => void;

let unauthorizedListener: UnauthorizedListener | null = null;

export function registerUnauthorizedListener(
  listener: UnauthorizedListener | null
): void {
  unauthorizedListener = listener;
}

export function loadStoredSession(): UsuarioSessao | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as UsuarioSessao;
    if (
      !parsed?.token ||
      !parsed?.matricula ||
      !parsed?.role ||
      typeof parsed.expiraEm !== "number"
    ) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    if (Date.now() >= parsed.expiraEm) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    return parsed;
  } catch {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return null;
  }
}

export function saveStoredSession(session: UsuarioSessao): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  skipAuth?: boolean;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, skipAuth = false, signal } = options;

  const headers = new Headers({
    Accept: "application/json, application/problem+json",
  });

  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (!skipAuth) {
    const session = loadStoredSession();
    if (session?.token) {
      headers.set("Authorization", `Bearer ${session.token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal,
    });
  } catch {
    throw new ApiError(
      0,
      "Não foi possível conectar ao servidor MagaLift. Verifique a rede do galpão.",
      "ERRO_REDE"
    );
  }

  if (response.ok) {
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  let problem: Partial<ProblemDetail> | null = null;
  try {
    problem = (await response.json()) as Partial<ProblemDetail>;
  } catch {
    problem = null;
  }

  const defaultMessage =
    response.status === 401
      ? "Sessão expirada ou credenciais inválidas."
      : response.status === 403
        ? "Você não possui permissão para esta operação."
        : response.status === 409
          ? "Operação bloqueada por conflito operacional."
          : "Erro inesperado ao comunicar com o servidor.";

  const apiError = new ApiError(
    response.status,
    problem?.detail || problem?.title || defaultMessage,
    problem?.code || `HTTP_${response.status}`,
    problem?.errors
  );

  if (response.status === 401 && !skipAuth) {
    clearStoredSession();
    if (unauthorizedListener) {
      unauthorizedListener();
    } else if (typeof window !== "undefined") {
      window.location.replace("/login");
    }
  }

  throw apiError;
}

export const magaliftApi = {
  login(payload: LoginRequest): Promise<LoginResponse> {
    return request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: payload,
      skipAuth: true,
    });
  },

  consultarStatusGeral(signal?: AbortSignal): Promise<StatusGeralOperadoresResponse> {
    return request<StatusGeralOperadoresResponse>("/api/operadores/status-geral", {
      method: "GET",
      signal,
    });
  },

  alterarMeuStatus(
    payload: AlterarStatusOperadorRequest
  ): Promise<OperadorStatusResponse> {
    return request<OperadorStatusResponse>("/api/operadores/me/status", {
      method: "PATCH",
      body: payload,
    });
  },

  criarSolicitacao(payload: CriarSolicitacaoRequest): Promise<SolicitacaoResponse> {
    return request<SolicitacaoResponse>("/api/solicitacoes", {
      method: "POST",
      body: payload,
    });
  },

  listarSolicitacoesAtivas(signal?: AbortSignal): Promise<SolicitacaoResponse[]> {
    return request<SolicitacaoResponse[]>("/api/solicitacoes/ativas", {
      method: "GET",
      signal,
    });
  },

  assumirSolicitacao(id: number): Promise<SolicitacaoResponse> {
    return request<SolicitacaoResponse>(`/api/solicitacoes/${id}/assumir`, {
      method: "PATCH",
    });
  },

  concluirSolicitacao(id: number): Promise<SolicitacaoResponse> {
    return request<SolicitacaoResponse>(`/api/solicitacoes/${id}/concluir`, {
      method: "PATCH",
    });
  },

  cancelarSolicitacao(id: number): Promise<SolicitacaoResponse> {
    return request<SolicitacaoResponse>(`/api/solicitacoes/${id}/cancelar`, {
      method: "PATCH",
    });
  },
};
