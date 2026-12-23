export type Role = "MOVIMENTADOR" | "OPERADOR_EMPILHADEIRA";

export type StatusOperador = "ONLINE" | "BANHEIRO" | "ALMOCO" | "OFFLINE";

export type AndarMezanino = "ANDAR_1" | "ANDAR_2" | "ANDAR_3" | "ANDAR_4";

export type StatusSolicitacao =
  | "PENDENTE"
  | "EM_ATENDIMENTO"
  | "CONCLUIDA"
  | "CANCELADA";

export type TipoEventoSolicitacao =
  | "CRIADA"
  | "ASSUMIDA"
  | "CONCLUIDA"
  | "CANCELADA";

export type WsConnectionState =
  | "CONNECTING"
  | "CONNECTED"
  | "RECONNECTING"
  | "DISCONNECTED";

export interface LoginRequest {
  matricula: string;
  senha: string;
}

export interface LoginResponse {
  token: string;
  tipo: string;
  expiraEmSegundos: number;
  usuarioId: number;
  matricula: string;
  nome: string;
  role: Role;
}

export interface UsuarioSessao {
  usuarioId: number;
  matricula: string;
  nome: string;
  role: Role;
  token: string;
  expiraEm: number;
}

export interface AlterarStatusOperadorRequest {
  status: StatusOperador;
}

export interface OperadorStatusResponse {
  operadorId: number;
  matricula: string;
  nome: string;
  statusAtual: StatusOperador;
  atualizadoEm: string;
  version: number;
}

export interface StatusGeralOperadoresResponse {
  sistemaDisponivelParaPedidos: boolean;
  statusAtual: StatusOperador;
  motivoBloqueio: string | null;
  operadoresOnline: number;
  operadoresEmBanheiro: number;
  operadoresEmAlmoco: number;
  operadoresOffline: number;
  operadores: OperadorStatusResponse[];
}

export interface OperadorStatusEvent {
  matricula: string;
  nomeOperador: string;
  statusAnterior: StatusOperador;
  statusNovo: StatusOperador;
  timestamp: string;
  sistemaDisponivelParaPedidos: boolean;
  operadoresOnline: number;
  motivoBloqueio: string | null;
}

export interface CriarSolicitacaoRequest {
  andar: AndarMezanino;
  quantidadeAproximada?: number | null;
  observacao?: string | null;
}

export interface SolicitacaoResponse {
  id: number;
  andar: AndarMezanino;
  quantidadeAproximada: number | null;
  observacao: string | null;
  status: StatusSolicitacao;
  movimentadorMatricula: string;
  movimentadorNome: string;
  operadorMatricula: string | null;
  operadorNome: string | null;
  criadoEm: string;
  iniciadoEm: string | null;
  concluidoEm: string | null;
  canceladoEm: string | null;
  version: number;
}

export interface SolicitacaoEvent {
  tipo: TipoEventoSolicitacao;
  solicitacao: SolicitacaoResponse;
  timestamp: string;
}

export interface ProblemDetail {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  code?: string;
  timestamp?: string;
  errors?: Record<string, string>;
}

export const ANDARES_MEZANINO: ReadonlyArray<{
  value: AndarMezanino;
  label: string;
  numero: string;
}> = [
  { value: "ANDAR_1", label: "ANDAR 1", numero: "1" },
  { value: "ANDAR_2", label: "ANDAR 2", numero: "2" },
  { value: "ANDAR_3", label: "ANDAR 3", numero: "3" },
  { value: "ANDAR_4", label: "ANDAR 4", numero: "4" },
];

export function formatarAndar(andar: AndarMezanino): string {
  return andar.replace("_", " ");
}
