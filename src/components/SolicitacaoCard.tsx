"use client";

import {
  Boxes,
  CheckCircle2,
  Clock,
  CornerDownLeft,
  Forklift,
  Loader2,
  MessageSquareText,
  User,
  XCircle,
} from "lucide-react";
import { formatarHorarioLocal, formatarTempoDecorrido } from "@/lib/alerts";
import {
  formatarAndar,
  type SolicitacaoResponse,
  type StatusSolicitacao,
} from "@/types/magalift";

interface SolicitacaoCardProps {
  solicitacao: SolicitacaoResponse;
  mode: "movimentador" | "operador";
  currentMatricula: string;
  agoraMs: number;
  selecionado?: boolean;
  operadorPodeAssumir?: boolean;
  acaoEmAndamento?: boolean;
  onSelect?: () => void;
  onAssumir?: (id: number) => void;
  onConcluir?: (id: number) => void;
  onCancelar?: (id: number) => void;
}

const STATUS_STYLE: Record<
  StatusSolicitacao,
  { label: string; badgeClass: string; borderClass: string }
> = {
  PENDENTE: {
    label: "PENDENTE",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    borderClass: "border-l-4 border-l-[#F59E0B]",
  },
  EM_ATENDIMENTO: {
    label: "EM ATENDIMENTO",
    badgeClass: "bg-blue-100 text-blue-900 border-blue-300",
    borderClass: "border-l-4 border-l-[#0086FF]",
  },
  CONCLUIDA: {
    label: "CONCLUÍDA",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-300",
    borderClass: "border-l-4 border-l-[#10B981]",
  },
  CANCELADA: {
    label: "CANCELADA",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    borderClass: "border-l-4 border-l-slate-400",
  },
};

export function SolicitacaoCard({
  solicitacao,
  mode,
  currentMatricula,
  agoraMs,
  selecionado = false,
  operadorPodeAssumir = true,
  acaoEmAndamento = false,
  onSelect,
  onAssumir,
  onConcluir,
  onCancelar,
}: SolicitacaoCardProps) {
  const style = STATUS_STYLE[solicitacao.status];
  const isDono = solicitacao.movimentadorMatricula === currentMatricula;
  const isOperadorResponsavel =
    solicitacao.operadorMatricula === currentMatricula;

  const podeCancelar =
    mode === "movimentador" &&
    solicitacao.status === "PENDENTE" &&
    isDono &&
    Boolean(onCancelar);

  const podeAssumir =
    mode === "operador" &&
    solicitacao.status === "PENDENTE" &&
    Boolean(onAssumir);

  const podeConcluir =
    mode === "operador" &&
    solicitacao.status === "EM_ATENDIMENTO" &&
    isOperadorResponsavel &&
    Boolean(onConcluir);

  return (
    <article
      data-solicitacao-id={solicitacao.id}
      onClick={onSelect}
      className={`rounded-2xl border bg-white p-4 shadow-sm transition-all sm:p-5 ${style.borderClass} ${
        selecionado
          ? "border-slate-900 ring-4 ring-[#0086FF]/40 shadow-md"
          : "border-slate-200 hover:shadow-md"
      }`}
    >
      {selecionado && (
        <div className="mb-3 flex items-center justify-between rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-white">
          <span>Selecionado no Coletor</span>
          <span className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 font-mono">
            <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
            ENTER
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Badge Gigante do Andar */}
        <div className="flex items-center gap-3">
          <div
            className={`flex items-center justify-center rounded-xl px-4 py-2.5 text-xl font-black tracking-tight sm:text-2xl ${
              solicitacao.status === "EM_ATENDIMENTO"
                ? "bg-[#0086FF] text-white"
                : solicitacao.status === "CONCLUIDA"
                  ? "bg-[#10B981] text-white"
                  : "bg-slate-900 text-white"
            }`}
          >
            {formatarAndar(solicitacao.andar)}
          </div>

          <div>
            <span
              className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-extrabold tracking-wide ${style.badgeClass}`}
            >
              {style.label}
            </span>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-600">
              <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>{formatarHorarioLocal(solicitacao.criadoEm)}</span>
              <span className="text-slate-300">•</span>
              <span className="text-slate-900">
                {formatarTempoDecorrido(solicitacao.criadoEm, agoraMs)}
              </span>
            </p>
          </div>
        </div>

        {/* ID + Quantidade */}
        <div className="flex items-center gap-2">
          {solicitacao.quantidadeAproximada !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-extrabold text-slate-800">
              <Boxes className="h-4 w-4 text-[#0086FF]" aria-hidden="true" />
              {solicitacao.quantidadeAproximada}{" "}
              {solicitacao.quantidadeAproximada === 1 ? "cx" : "cxs"}
            </span>
          )}
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-500">
            #{solicitacao.id}
          </span>
        </div>
      </div>

      {/* Detalhes do Solicitante / Operador / Observação */}
      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Movimentador:{" "}
            <strong className="text-slate-900">
              {solicitacao.movimentadorNome}
            </strong>{" "}
            <span className="font-mono text-xs font-bold text-slate-500">
              ({solicitacao.movimentadorMatricula})
            </span>
            {isDono && mode === "movimentador" && (
              <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs font-bold text-[#0070D6]">
                Você
              </span>
            )}
          </span>

          {solicitacao.operadorMatricula && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-blue-900">
              <Forklift className="h-4 w-4 text-[#0086FF]" aria-hidden="true" />
              Operador:{" "}
              <strong>{solicitacao.operadorNome}</strong>{" "}
              <span className="font-mono text-xs font-bold text-blue-700">
                ({solicitacao.operadorMatricula})
              </span>
            </span>
          )}
        </div>

        {solicitacao.observacao && (
          <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
            <MessageSquareText
              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span>{solicitacao.observacao}</span>
          </p>
        )}
      </div>

      {/* Ações Contextuais Grandes (teclado ENTER ou toque) */}
      {(podeAssumir || podeConcluir || podeCancelar) && (
        <div className="mt-4">
          {podeAssumir && (
            <button
              type="button"
              disabled={acaoEmAndamento || !operadorPodeAssumir}
              onClick={(e) => {
                e.stopPropagation();
                onAssumir?.(solicitacao.id);
              }}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#0086FF] px-5 text-base font-extrabold text-white shadow-sm transition-colors hover:bg-[#0070D6] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {acaoEmAndamento ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Forklift className="h-5 w-5" aria-hidden="true" />
              )}
              {operadorPodeAssumir
                ? selecionado
                  ? "Assumir Pedido [ENTER]"
                  : "Assumir Pedido"
                : "Fique ONLINE [1] para assumir"}
            </button>
          )}

          {podeConcluir && (
            <button
              type="button"
              disabled={acaoEmAndamento}
              onClick={(e) => {
                e.stopPropagation();
                onConcluir?.(solicitacao.id);
              }}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 text-base font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {acaoEmAndamento ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              )}
              {selecionado ? "Concluir Entrega [ENTER]" : "Concluir Entrega"}
            </button>
          )}

          {podeCancelar && (
            <button
              type="button"
              disabled={acaoEmAndamento}
              onClick={(e) => {
                e.stopPropagation();
                onCancelar?.(solicitacao.id);
              }}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-red-200 bg-[#FEF2F2] px-5 text-base font-extrabold text-red-700 transition-colors hover:border-red-300 hover:bg-red-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {acaoEmAndamento ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <XCircle className="h-5 w-5" aria-hidden="true" />
              )}
              Cancelar Pedido [C]
            </button>
          )}
        </div>
      )}
    </article>
  );
}
