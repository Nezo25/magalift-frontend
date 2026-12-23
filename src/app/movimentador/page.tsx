"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { HeaderOperacional } from "@/components/HeaderOperacional";
import { SolicitacaoCard } from "@/components/SolicitacaoCard";
import { StatusBanner } from "@/components/StatusBanner";
import { useAuth, useRequireAuth } from "@/contexts/AuthContext";
import { useMagaliftSocket } from "@/hooks/useMagaliftSocket";
import { ApiError, magaliftApi } from "@/lib/api";
import {
  ANDARES_MEZANINO,
  formatarAndar,
  type AndarMezanino,
  type OperadorStatusEvent,
  type SolicitacaoEvent,
  type SolicitacaoResponse,
  type StatusOperador,
} from "@/types/magalift";

interface StatusSistemaState {
  disponivel: boolean;
  statusAtual: StatusOperador;
  operadoresOnline: number;
  motivoBloqueio: string | null;
}

const STATUS_INICIAL: StatusSistemaState = {
  disponivel: false,
  statusAtual: "OFFLINE",
  operadoresOnline: 0,
  motivoBloqueio: null,
};

function ordenarFifo(lista: SolicitacaoResponse[]): SolicitacaoResponse[] {
  return [...lista].sort((a, b) => {
    const diff = Date.parse(a.criadoEm) - Date.parse(b.criadoEm);
    return diff !== 0 ? diff : a.id - b.id;
  });
}

export default function MovimentadorPage() {
  const { logout } = useAuth();
  const { session, isChecking } = useRequireAuth("MOVIMENTADOR");

  const [statusSistema, setStatusSistema] =
    useState<StatusSistemaState>(STATUS_INICIAL);
  const [solicitacoesAtivas, setSolicitacoesAtivas] = useState<
    SolicitacaoResponse[]
  >([]);
  const [concluidasRecentes, setConcluidasRecentes] = useState<
    SolicitacaoResponse[]
  >([]);
  const [carregandoDados, setCarregandoDados] = useState(true);
  const [enviandoAndar, setEnviandoAndar] = useState<AndarMezanino | null>(null);
  const [cancelandoId, setCancelandoId] = useState<number | null>(null);

  const [mostrarDetalhes, setMostrarDetalhes] = useState(false);
  const [quantidadeAproximada, setQuantidadeAproximada] = useState("");
  const [observacao, setObservacao] = useState("");

  const [alertaConflito, setAlertaConflito] = useState<string | null>(null);
  const [feedbackSucesso, setFeedbackSucesso] = useState<string | null>(null);
  const [agoraMs, setAgoraMs] = useState(() => Date.now());

  // Atualiza relógio de tempo de espera a cada 15 segundos
  useEffect(() => {
    const timer = window.setInterval(() => setAgoraMs(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Auto-oculta toast de sucesso após 4s
  useEffect(() => {
    if (!feedbackSucesso) return;
    const timer = window.setTimeout(() => setFeedbackSucesso(null), 4000);
    return () => window.clearTimeout(timer);
  }, [feedbackSucesso]);

  const carregarDadosIniciais = useCallback(async () => {
    try {
      const [statusGeral, ativas] = await Promise.all([
        magaliftApi.consultarStatusGeral(),
        magaliftApi.listarSolicitacoesAtivas(),
      ]);

      setStatusSistema({
        disponivel: statusGeral.sistemaDisponivelParaPedidos,
        statusAtual: statusGeral.statusAtual,
        operadoresOnline: statusGeral.operadoresOnline,
        motivoBloqueio: statusGeral.motivoBloqueio,
      });
      setSolicitacoesAtivas(ordenarFifo(ativas));
    } catch (err) {
      if (err instanceof ApiError && !err.isUnauthorized) {
        setAlertaConflito(err.message);
      }
    } finally {
      setCarregandoDados(false);
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    void carregarDadosIniciais();
  }, [session, carregarDadosIniciais]);

  const handleOperadorStatusEvent = useCallback((event: OperadorStatusEvent) => {
    const statusAtual: StatusOperador = event.sistemaDisponivelParaPedidos
      ? "ONLINE"
      : event.statusNovo;

    setStatusSistema({
      disponivel: event.sistemaDisponivelParaPedidos,
      statusAtual,
      operadoresOnline: event.operadoresOnline,
      motivoBloqueio: event.motivoBloqueio,
    });

    if (event.sistemaDisponivelParaPedidos) {
      setAlertaConflito(null);
    }
  }, []);

  const handleSolicitacaoEvent = useCallback((event: SolicitacaoEvent) => {
    const item = event.solicitacao;

    if (event.tipo === "CRIADA" || event.tipo === "ASSUMIDA") {
      setSolicitacoesAtivas((prev) => {
        const semAntigo = prev.filter((s) => s.id !== item.id);
        return ordenarFifo([...semAntigo, item]);
      });
      return;
    }

    if (event.tipo === "CONCLUIDA") {
      setSolicitacoesAtivas((prev) => prev.filter((s) => s.id !== item.id));
      setConcluidasRecentes((prev) => [
        item,
        ...prev.filter((s) => s.id !== item.id),
      ].slice(0, 5));
      return;
    }

    if (event.tipo === "CANCELADA") {
      setSolicitacoesAtivas((prev) => prev.filter((s) => s.id !== item.id));
    }
  }, []);

  const { connectionState } = useMagaliftSocket({
    token: session?.token ?? null,
    enabled: Boolean(session),
    onOperadorStatus: handleOperadorStatusEvent,
    onSolicitacao: handleSolicitacaoEvent,
    onReconnected: () => {
      void carregarDadosIniciais();
    },
  });

  const andaresPendentes = useMemo(() => {
    const set = new Set<AndarMezanino>();
    for (const s of solicitacoesAtivas) {
      if (s.status === "PENDENTE") {
        set.add(s.andar);
      }
    }
    return set;
  }, [solicitacoesAtivas]);

  async function handleSolicitarAndar(andar: AndarMezanino) {
    setAlertaConflito(null);
    setFeedbackSucesso(null);

    const qtdParsed = quantidadeAproximada.trim()
      ? Number.parseInt(quantidadeAproximada.trim(), 10)
      : null;

    if (qtdParsed !== null && (Number.isNaN(qtdParsed) || qtdParsed < 1 || qtdParsed > 1000)) {
      setAlertaConflito("A quantidade aproximada deve estar entre 1 e 1000 caixas.");
      return;
    }

    setEnviandoAndar(andar);
    try {
      const criada = await magaliftApi.criarSolicitacao({
        andar,
        quantidadeAproximada: qtdParsed,
        observacao: observacao.trim() || null,
      });

      setSolicitacoesAtivas((prev) => {
        const semAntigo = prev.filter((s) => s.id !== criada.id);
        return ordenarFifo([...semAntigo, criada]);
      });
      setQuantidadeAproximada("");
      setObservacao("");
      setMostrarDetalhes(false);
      setFeedbackSucesso(
        `Solicitação #${criada.id} enviada para o ${formatarAndar(andar)}!`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setAlertaConflito(err.message);
        if (err.isConflict) {
          void carregarDadosIniciais();
        }
      } else {
        setAlertaConflito("Erro ao enviar solicitação. Tente novamente.");
      }
    } finally {
      setEnviandoAndar(null);
    }
  }

  async function handleCancelar(id: number) {
    setAlertaConflito(null);
    setFeedbackSucesso(null);
    setCancelandoId(id);

    try {
      await magaliftApi.cancelarSolicitacao(id);
      setSolicitacoesAtivas((prev) => prev.filter((s) => s.id !== id));
      setFeedbackSucesso(`Solicitação #${id} cancelada.`);
    } catch (err) {
      if (err instanceof ApiError) {
        setAlertaConflito(err.message);
        if (err.isConflict) {
          void carregarDadosIniciais();
        }
      } else {
        setAlertaConflito("Não foi possível cancelar a solicitação.");
      }
    } finally {
      setCancelandoId(null);
    }
  }

  if (isChecking || !session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F6F9]">
        <Loader2 className="h-9 w-9 animate-spin text-[#0086FF]" aria-hidden="true" />
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F9] pb-12">
      <HeaderOperacional
        nome={session.nome}
        matricula={session.matricula}
        role={session.role}
        connectionState={connectionState}
        onLogout={logout}
      />

      <main className="mx-auto max-w-4xl space-y-6 px-4 pt-5">
        {/* Banner Global em Tempo Real */}
        <StatusBanner
          disponivel={statusSistema.disponivel}
          statusAtual={statusSistema.statusAtual}
          operadoresOnline={statusSistema.operadoresOnline}
          motivoBloqueio={statusSistema.motivoBloqueio}
          carregando={carregandoDados}
        />

        {/* Alerta de Conflito (409) ou Erro */}
        {alertaConflito && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-2xl border-2 border-amber-300 bg-[#FFFBEB] p-4 text-sm font-bold text-amber-950 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]"
                aria-hidden="true"
              />
              <span>{alertaConflito}</span>
            </div>
            <button
              type="button"
              onClick={() => setAlertaConflito(null)}
              aria-label="Fechar aviso"
              className="rounded-lg p-1 text-amber-800 hover:bg-amber-200/60"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Toast de Sucesso */}
        {feedbackSucesso && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-[#ECFDF5] p-4 text-sm font-extrabold text-emerald-900 shadow-sm"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>{feedbackSucesso}</span>
          </div>
        )}

        {/* Seção: Solicitar Caixas (Grade 2x2 de Andares Gigantes) */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-black text-slate-900">
                <Layers className="h-6 w-6 text-[#0086FF]" aria-hidden="true" />
                Solicitar Caixas no Mezanino
              </h1>
              <p className="mt-0.5 text-sm font-medium text-slate-500">
                Toque no andar desejado para chamar a empilhadeira imediatamente.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setMostrarDetalhes((prev) => !prev)}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              <Boxes className="h-4 w-4 text-[#0086FF]" aria-hidden="true" />
              Qtd / Obs (opcional)
              {mostrarDetalhes ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {mostrarDetalhes && (
            <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="qtd-caixas"
                  className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-slate-600"
                >
                  Qtd. Aproximada
                </label>
                <input
                  id="qtd-caixas"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1000}
                  placeholder="Ex: 10"
                  value={quantidadeAproximada}
                  onChange={(e) => setQuantidadeAproximada(e.target.value)}
                  className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-3 text-base font-bold text-slate-900 focus:border-[#0086FF] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="obs-pedido"
                  className="mb-1.5 block text-xs font-extrabold uppercase tracking-wide text-slate-600"
                >
                  Observação Curta
                </label>
                <input
                  id="obs-pedido"
                  type="text"
                  maxLength={255}
                  placeholder="Ex: Caixas grandes / corredor B"
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  className="h-12 w-full rounded-xl border-2 border-slate-200 bg-white px-3 text-base font-medium text-slate-900 focus:border-[#0086FF] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Grade 2x2 de Botões Gigantes */}
          <div className="mt-5 grid grid-cols-2 gap-4">
            {ANDARES_MEZANINO.map((andar) => {
              const jaPendente = andaresPendentes.has(andar.value);
              const bloqueado = !statusSistema.disponivel;
              const enviandoEste = enviandoAndar === andar.value;
              const desabilitado =
                bloqueado || jaPendente || enviandoAndar !== null || carregandoDados;

              return (
                <button
                  key={andar.value}
                  type="button"
                  disabled={desabilitado}
                  onClick={() => handleSolicitarAndar(andar.value)}
                  className={`group relative flex min-h-28 flex-col items-center justify-center rounded-2xl border-2 px-4 py-5 text-center transition-all sm:min-h-32 ${
                    bloqueado
                      ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                      : jaPendente
                        ? "cursor-not-allowed border-amber-300 bg-[#FFFBEB] text-amber-900"
                        : "border-[#0086FF] bg-[#0086FF] text-white shadow-sm hover:border-[#0070D6] hover:bg-[#0070D6] active:scale-[0.98]"
                  }`}
                >
                  {enviandoEste ? (
                    <Loader2 className="h-8 w-8 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span className="text-2xl font-black tracking-tight sm:text-3xl">
                        {andar.label}
                      </span>
                      <span
                        className={`mt-1.5 rounded-full px-3 py-0.5 text-xs font-extrabold uppercase tracking-wide ${
                          bloqueado
                            ? "bg-slate-200 text-slate-500"
                            : jaPendente
                              ? "bg-amber-200 text-amber-950"
                              : "bg-white/20 text-white"
                        }`}
                      >
                        {bloqueado
                          ? "Bloqueado"
                          : jaPendente
                            ? "Já Pendente"
                            : "Solicitar"}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Seção: Pedidos Ativos / Fila do Mezanino */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              Fila Ativa do Mezanino ({solicitacoesAtivas.length})
            </h2>
            <button
              type="button"
              onClick={() => void carregarDadosIniciais()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Atualizar
            </button>
          </div>

          {carregandoDados ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#0086FF]" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-500">
                Carregando fila em tempo real...
              </p>
            </div>
          ) : solicitacoesAtivas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-base font-extrabold text-slate-700">
                Nenhuma solicitação ativa no momento
              </p>
              <p className="mt-1 text-sm font-medium text-slate-500">
                Quando um andar precisar de caixas, toque no botão correspondente acima.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {solicitacoesAtivas.map((solicitacao) => (
                <SolicitacaoCard
                  key={solicitacao.id}
                  solicitacao={solicitacao}
                  mode="movimentador"
                  currentMatricula={session.matricula}
                  agoraMs={agoraMs}
                  acaoEmAndamento={cancelandoId === solicitacao.id}
                  onCancelar={handleCancelar}
                />
              ))}
            </div>
          )}
        </section>

        {/* Seção: Concluídas nesta sessão (confirmação visual em tempo real) */}
        {concluidasRecentes.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-emerald-900">
              Entregas Concluídas Recentemente ({concluidasRecentes.length})
            </h2>
            <div className="space-y-3">
              {concluidasRecentes.map((solicitacao) => (
                <SolicitacaoCard
                  key={`done-${solicitacao.id}`}
                  solicitacao={solicitacao}
                  mode="movimentador"
                  currentMatricula={session.matricula}
                  agoraMs={agoraMs}
                />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
