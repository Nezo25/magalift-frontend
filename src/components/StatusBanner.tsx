"use client";

import {
  AlertTriangle,
  CheckCircle2,
  OctagonAlert,
  UtensilsCrossed,
} from "lucide-react";
import type { StatusOperador } from "@/types/magalift";

interface StatusBannerProps {
  disponivel: boolean;
  statusAtual: StatusOperador;
  operadoresOnline: number;
  motivoBloqueio: string | null;
  carregando?: boolean;
}

export function StatusBanner({
  disponivel,
  statusAtual,
  operadoresOnline,
  motivoBloqueio,
  carregando = false,
}: StatusBannerProps) {
  if (carregando) {
    return (
      <div className="animate-pulse rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm">
        <div className="h-6 w-2/3 rounded bg-slate-200" />
        <div className="mt-2 h-4 w-1/2 rounded bg-slate-100" />
      </div>
    );
  }

  if (disponivel) {
    return (
      <section
        role="status"
        aria-live="polite"
        className="flex items-center gap-4 rounded-2xl border-2 border-[#10B981] bg-[#ECFDF5] p-4 shadow-sm sm:p-5"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#10B981] text-white">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-base font-extrabold leading-tight text-emerald-950 sm:text-lg">
            Empilhadeira ONLINE — Pedidos liberados
          </p>
          <p className="mt-0.5 text-sm font-semibold text-emerald-800">
            {operadoresOnline === 1
              ? "1 operador ativo pronto para atender o mezanino."
              : `${operadoresOnline} operadores ativos prontos para atender o mezanino.`}
          </p>
        </div>
      </section>
    );
  }

  const isBanheiro = statusAtual === "BANHEIRO";
  const isAlmoco = statusAtual === "ALMOCO";

  const containerClass = isAlmoco
    ? "border-orange-500 bg-orange-50"
    : isBanheiro
      ? "border-[#F59E0B] bg-[#FFFBEB]"
      : "border-[#EF4444] bg-[#FEF2F2]";

  const iconBgClass = isAlmoco
    ? "bg-orange-500"
    : isBanheiro
      ? "bg-[#F59E0B]"
      : "bg-[#EF4444]";

  const titleClass = isAlmoco
    ? "text-orange-950"
    : isBanheiro
      ? "text-amber-950"
      : "text-red-950";

  const subtitleClass = isAlmoco
    ? "text-orange-800"
    : isBanheiro
      ? "text-amber-800"
      : "text-red-800";

  const titulo = isAlmoco
    ? "Empilhadeira em PAUSA DE ALMOÇO — Aguarde o retorno"
    : isBanheiro
      ? "Empilhadeira em PAUSA (Banheiro) — Aguarde o retorno"
      : "Empilhadeira OFFLINE — Novos pedidos bloqueados";

  return (
    <section
      role="alert"
      aria-live="assertive"
      className={`flex items-center gap-4 rounded-2xl border-2 p-4 shadow-sm sm:p-5 ${containerClass}`}
    >
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white ${iconBgClass}`}
      >
        {isAlmoco ? (
          <UtensilsCrossed className="h-7 w-7" aria-hidden="true" />
        ) : isBanheiro ? (
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        ) : (
          <OctagonAlert className="h-7 w-7" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-base font-extrabold leading-tight sm:text-lg ${titleClass}`}>
          {titulo}
        </p>
        <p className={`mt-0.5 text-sm font-semibold ${subtitleClass}`}>
          {motivoBloqueio ||
            "Empilhadeira em pausa ou OFFLINE — Aguarde o retorno para solicitar caixas."}
        </p>
      </div>
    </section>
  );
}
