"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Coffee,
  Loader2,
  PowerOff,
  Radio,
  RefreshCw,
  X,
} from "lucide-react";
import { HeaderOperacional } from "@/components/HeaderOperacional";
import { SolicitacaoCard } from "@/components/SolicitacaoCard";
import { useAuth, useRequireAuth } from "@/contexts/AuthContext";
import { useMagaliftSocket } from "@/hooks/useMagaliftSocket";
import { dispararAlertaNovoPedido } from "@/lib/alerts";
import { ApiError, magaliftApi } from "@/lib/api";
import {
  formatarAndar,
  type OperadorStatusEvent,
  type SolicitacaoEvent,
  type SolicitacaoResponse,
  type StatusOperador,
} from "@/types/magalift";

function ordenarFifo(lista: SolicitacaoResponse[]): SolicitacaoResponse[] {
  return [...lista].sort((a, b) => {
    const diff = Date.parse(a.criadoEm) - Date.parse(b.criadoEm);
    return diff !== 0 ? diff : a.id - b.id;
  });
}

export default function OperadorPage() {
  const { logout } = useAuth();
  const { session, isChecking } = useRequireAuth("OPERADOR_EMPILHADEIRA");

  const [meuStatus, setMeuStatus] = useState<StatusOperador>("OFFLINE");
  const [alterandoStatus, setAlterandoStatus] = useState<StatusOperador | null>(
    null
  );
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoResponse[]>([]);
  const [carregandoDados, setCarregandoDados] = useState(true);
  const [processandoSolicitacaoId, setProcessandoSolicitacaoId] = useState<
    number | null
  >(null);

  const [somAtivo, setSomAtivo] = useState(true);
  const [novoPedidoDestaque, setNovoPedidoDestaque] =
    useState<SolicitacaoResponse | null>(null);
  const [alertaErro, setAlertaErro] = useState<string | null>(null);
  const [feedbackSucesso, setFeedbackSucesso] = useState<string | null>(null);
  const [agoraMs, setAgoraMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setAgoraMs(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!feedbackSucesso) return;
    const timer = window.setTimeout(() => setFeedbackSucesso(null), 4000);
    return () => window.clearTimeout(timer);
  }, [feedbackSucesso]);

  useEffect(() => {
    if (!novoPedidoDestaque) return;
    const timer = window.setTimeout(() => setNovoPedidoDestaque(null), 7000);
    return () => window.clearTimeout(timer);
  }, [novoPedidoDestaque]);

  const carregarDados = useCallback(async () => {
    if (!session) return;
    try {
      const [statusGeral, ativas] = await Promise.all([
        magaliftApi.consultarStatusGeral(),
        magaliftApi.listarSolicitacoesAtivas(),
      ]);

      const minhaSessao = statusGeral.operadores.find(
        (op) => op.matricula === session.matricula
      );
      setMeuStatus(minhaSessao?.statusAtual ?? "OFFLINE");
      setSolicitacoes(ordenarFifo(ativas));
    } catch (err) {
      if (err instanceof ApiError && !err.isUnauthorized) {
        setAlertaErro(err.message);
      }
    } finally {
      setCarregandoDados(false);
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    void carregarDados();
  }, [session, carregarDados]);

  const handleOperadorStatusEvent = useCallback(
    (event: OperadorStatusEvent) => {
      if (session && event.matricula === session.matricula) {
        setMeuStatus(event.statusNovo);
      }
    },
    [session]
  );

  const handleSolicitacaoEvent = useCallback(
    (event: SolicitacaoEvent) => {
      const item = event.solicitacao;

      if (event.tipo === "CRIADA") {
        setSolicitacoes((prev) => {
          const jaExiste = prev.some((s) => s.id === item.id);
          if (!jaExiste) {
            dispararAlertaNovoPedido(somAtivo);
            setNovoPedidoDestaque(item);
          }
          const semAntigo = prev.filter((s) => s.id !== item.id);
          return ordenarFifo([...semAntigo, item]);
        });
        return;
      }

      if (event.tipo === "ASSUMIDA") {
        setSolicitacoes((prev) => {
          const semAntigo = prev.filter((s) => s.id !== item.id);
          return ordenarFifo([...semAntigo, item]);
        });
        return;
      }

      if (event.tipo === "CONCLUIDA" || event.tipo === "CANCELADA") {
        setSolicitacoes((prev) => prev.filter((s) => s.id !== item.id));
      }
    },
    [somAtivo]
  );

  const { connectionState } = useMagaliftSocket({
    token: session?.token ?? null,
    enabled: Boolean(session),
    onOperadorStatus: handleOperadorStatusEvent,
    onSolicitacao: handleSolicitacaoEvent,
    onReconnected: () => {
      void carregarDados();
    },
  });

  async function handleAlterarStatus(novoStatus: StatusOperador) {
    if (novoStatus === meuStatus || alterandoStatus !== null) {
      return;
    }

    setAlertaErro(null);
    setFeedbackSucesso(null);
    setAlterandoStatus(novoStatus);

    try {
      const atualizado = await magaliftApi.alterarMeuStatus({
        status: novoStatus,
      });
      setMeuStatus(atualizado.statusAtual);
      setFeedbackSucesso(`Seu status operacional foi alterado para ${atualizado.statusAtual}.`);
    } catch (err) {
      if (err instanceof ApiError) {
        setAlertaErro(err.message);
        if (err.isConflict) {
          void carregarDados();
        }
      } else {
        setAlertaErro("Não foi possível atualizar seu status.");
      }
    } finally {
      setAlterandoStatus(null);
    }
  }

  async function handleAssumir(id: number) {
    setAlertaErro(null);
    setFeedbackSucesso(null);
    setProcessandoSolicitacaoId(id);

    try {
      const atualizada = await magaliftApi.assumirSolicitacao(id);
      setSolicitacoes((prev) =>
        ordenarFifo([...prev.filter((s) => s.id !== atualizada.id), atualizada])
      );
      setNovoPedidoDestaque((atual) => (atual?.id === id ? null : atual));
      setFeedbackSucesso(
        `Você assumiu o pedido #${id} (${formatarAndar(atualizada.andar)}).`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setAlertaErro(err.message);
        if (err.isConflict) {
          void carregarDados();
        }
      } else {
        setAlertaErro("Erro ao assumir solicitação.");
      }
    } finally {
      setProcessandoSolicitacaoId(null);
    }
  }

  async function handleConcluir(id: number) {
    setAlertaErro(null);
    setFeedbackSucesso(null);
    setProcessandoSolicitacaoId(id);

    try {
      const concluida = await magaliftApi.concluirSolicitacao(id);
      setSolicitacoes((prev) => prev.filter((s) => s.id !== concluida.id));
      setFeedbackSucesso(
        `Entrega #${id} (${formatarAndar(concluida.andar)}) concluída com sucesso!`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setAlertaErro(err.message);
        if (err.isConflict) {
          void carregarDados();
        }
      } else {
        setAlertaErro("Erro ao concluir entrega.");
      }
    } finally {
      setProcessandoSolicitacaoId(null);
    }
  }

  const totalPendentes = useMemo(
    () => solicitacoes.filter((s) => s.status === "PENDENTE").length,
    [solicitacoes]
  );

  const totalEmAtendimento = useMemo(
    () => solicitacoes.filter((s) => s.status === "EM_ATENDIMENTO").length,
    [solicitacoes]
  );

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
        somAtivo={somAtivo}
        onToggleSom={() => setSomAtivo((prev) => !prev)}
      />

      <main className="mx-auto max-w-4xl space-y-6 px-4 pt-5">
        {/* Flash Visual de Novo Pedido */}
        {novoPedidoDestaque && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#0086FF] bg-[#0086FF] p-4 text-white shadow-md"
          >
            <div className="flex items-center gap-3">
              <BellRing className="h-7 w-7 shrink-0 animate-bounce" aria-hidden="true" />
              <div>
                <p className="text-base font-black uppercase tracking-wide">
                  Novo Pedido Recebido — {formatarAndar(novoPedidoDestaque.andar)}
                </p>
                <p className="text-sm font-semibold text-blue-100">
                  Solicitado por {novoPedidoDestaque.movimentadorNome} (
                  {novoPedidoDestaque.movimentadorMatricula})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNovoPedidoDestaque(null)}
              aria-label="Dispensar alerta de novo pedido"
              className="rounded-xl p-1.5 hover:bg-white/15"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Seletor de Status Operacional Obrigatório */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-xl font-black text-slate-900">
                Status da Empilhadeira
              </h1>
              <p className="mt-0.5 text-sm font-medium text-slate-500">
                Mantenha seu estado atualizado para liberar ou pausar pedidos do mezanino.
              </p>
            </div>
            <span
              className={`rounded-xl px-3.5 py-1.5 text-sm font-black uppercase tracking-wide ${
                meuStatus === "ONLINE"
                  ? "bg-[#ECFDF5] text-emerald-800 ring-2 ring-[#10B981]"
                  : meuStatus === "BANHEIRO"
                    ? "bg-[#FFFBEB] text-amber-900 ring-2 ring-[#F59E0B]"
                    : "bg-[#FEF2F2] text-red-800 ring-2 ring-[#EF4444]"
              }`}
            >
              ATUAL: {meuStatus}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {/* Botão ONLINE */}
            <button
              type="button"
              disabled={alterandoStatus !== null || meuStatus === "ONLINE"}
              onClick={() => handleAlterarStatus("ONLINE")}
              aria-pressed={meuStatus === "ONLINE"}
              className={`flex min-h-16 items-center justify-center gap-2.5 rounded-2xl border-2 px-4 text-lg font-black tracking-wide transition-all ${
                meuStatus === "ONLINE"
                  ? "border-[#10B981] bg-[#10B981] text-white shadow-md ring-4 ring-emerald-200"
                  : "border-emerald-200 bg-[#ECFDF5] text-emerald-900 hover:border-[#10B981] hover:bg-emerald-100 active:scale-[0.98]"
              } disabled:cursor-default`}
            >
              {alterandoStatus === "ONLINE" ? (
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              ) : (
                <Radio className="h-6 w-6" aria-hidden="true" />
              )}
              ONLINE
            </button>

            {/* Botão BANHEIRO */}
            <button
              type="button"
              disabled={
                alterandoStatus !== null ||
                meuStatus === "BANHEIRO" ||
                meuStatus === "OFFLINE"
              }
              onClick={() => handleAlterarStatus("BANHEIRO")}
              aria-pressed={meuStatus === "BANHEIRO"}
              className={`flex min-h-16 items-center justify-center gap-2.5 rounded-2xl border-2 px-4 text-lg font-black tracking-wide transition-all ${
                meuStatus === "BANHEIRO"
                  ? "border-[#F59E0B] bg-[#F59E0B] text-white shadow-md ring-4 ring-amber-200"
                  : meuStatus === "OFFLINE"
                    ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                    : "border-amber-200 bg-[#FFFBEB] text-amber-900 hover:border-[#F59E0B] hover:bg-amber-100 active:scale-[0.98]"
              }`}
            >
              {alterandoStatus === "BANHEIRO" ? (
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              ) : (
                <Coffee className="h-6 w-6" aria-hidden="true" />
              )}
              BANHEIRO
            </button>

            {/* Botão OFFLINE */}
            <button
              type="button"
              disabled={alterandoStatus !== null || meuStatus === "OFFLINE"}
              onClick={() => handleAlterarStatus("OFFLINE")}
              aria-pressed={meuStatus === "OFFLINE"}
              className={`flex min-h-16 items-center justify-center gap-2.5 rounded-2xl border-2 px-4 text-lg font-black tracking-wide transition-all ${
                meuStatus === "OFFLINE"
                  ? "border-[#EF4444] bg-[#EF4444] text-white shadow-md ring-4 ring-red-200"
                  : "border-red-200 bg-[#FEF2F2] text-red-800 hover:border-[#EF4444] hover:bg-red-100 active:scale-[0.98]"
              } disabled:cursor-default`}
            >
              {alterandoStatus === "OFFLINE" ? (
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              ) : (
                <PowerOff className="h-6 w-6" aria-hidden="true" />
              )}
              OFFLINE
            </button>
          </div>

          {/* Aviso Contextual de Pausa / Offline */}
          {meuStatus === "BANHEIRO" && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-[#F59E0B] bg-[#FFFBEB] p-4 text-sm font-extrabold text-amber-950"
            >
              <AlertTriangle className="h-6 w-6 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <span>
                Você está em pausa. Novos pedidos estão bloqueados para o mezanino.
              </span>
            </div>
          )}

          {meuStatus === "OFFLINE" && (
            <div
              role="status"
              className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-red-200 bg-[#FEF2F2] p-4 text-sm font-extrabold text-red-900"
            >
              <PowerOff className="h-6 w-6 shrink-0 text-[#EF4444]" aria-hidden="true" />
              <span>
                Você está OFFLINE. Toque em <strong>ONLINE</strong> ao iniciar o turno para liberar os pedidos do mezanino.
              </span>
            </div>
          )}
        </section>

        {/* Alertas de Erro (409 / Concorrência) e Sucesso */}
        {alertaErro && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-2xl border-2 border-red-200 bg-[#FEF2F2] p-4 text-sm font-bold text-red-900 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" aria-hidden="true" />
              <span>{alertaErro}</span>
            </div>
            <button
              type="button"
              onClick={() => setAlertaErro(null)}
              aria-label="Fechar erro"
              className="rounded-lg p-1 text-red-700 hover:bg-red-200/60"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {feedbackSucesso && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-[#ECFDF5] p-4 text-sm font-extrabold text-emerald-900 shadow-sm"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span>{feedbackSucesso}</span>
          </div>
        )}

        {/* Fila de Solicitações em Tempo Real (FIFO) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">
                Fila de Solicitações (FIFO)
              </h2>
              <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900">
                {totalPendentes} Pendente{totalPendentes === 1 ? "" : "s"}
              </span>
              <span className="rounded-lg bg-blue-100 px-2.5 py-1 text-xs font-extrabold text-blue-900">
                {totalEmAtendimento} Em Atendimento
              </span>
            </div>

            <button
              type="button"
              onClick={() => void carregarDados()}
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
                Sincronizando fila de pedidos...
              </p>
            </div>
          ) : solicitacoes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-lg font-extrabold text-slate-700">
                Fila zerada — nenhum pedido pendente
              </p>
              <p className="mt-1 text-sm font-medium text-slate-500">
                Novos chamados do mezanino aparecerão aqui automaticamente com alerta sonoro.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {solicitacoes.map((solicitacao) => (
                <SolicitacaoCard
                  key={solicitacao.id}
                  solicitacao={solicitacao}
                  mode="operador"
                  currentMatricula={session.matricula}
                  agoraMs={agoraMs}
                  operadorPodeAssumir={meuStatus === "ONLINE"}
                  acaoEmAndamento={processandoSolicitacaoId === solicitacao.id}
                  onAssumir={handleAssumir}
                  onConcluir={handleConcluir}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
