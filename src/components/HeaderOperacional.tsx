"use client";

import { LogOut, PackageCheck, Volume2, VolumeX, Wifi, WifiOff } from "lucide-react";
import type { Role, WsConnectionState } from "@/types/magalift";

interface HeaderOperacionalProps {
  nome: string;
  matricula: string;
  role: Role;
  connectionState: WsConnectionState;
  onLogout: () => void;
  somAtivo?: boolean;
  onToggleSom?: () => void;
}

export function HeaderOperacional({
  nome,
  matricula,
  role,
  connectionState,
  onLogout,
  somAtivo,
  onToggleSom,
}: HeaderOperacionalProps) {
  const isLive = connectionState === "CONNECTED";
  const isReconnecting =
    connectionState === "RECONNECTING" || connectionState === "CONNECTING";

  const roleLabel =
    role === "OPERADOR_EMPILHADEIRA" ? "Empilhadeira" : "Mezanino";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        {/* Marca MagaLift + Identificação do Colaborador */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0086FF] text-white shadow-sm">
            <PackageCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Maga<span className="text-[#0086FF]">Lift</span>
              </span>
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-[#0070D6]">
                {roleLabel}
              </span>
            </div>
            <p className="truncate text-sm font-medium text-slate-600">
              {nome}{" "}
              <span className="font-mono font-bold text-slate-800">
                • {matricula}
              </span>
            </p>
          </div>
        </div>

        {/* Status WebSocket + Ações */}
        <div className="flex shrink-0 items-center gap-2">
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${
              isLive
                ? "border-emerald-200 bg-[#ECFDF5] text-emerald-800"
                : "border-red-200 bg-[#FEF2F2] text-red-700"
            }`}
          >
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  isLive ? "bg-[#10B981]" : "bg-[#EF4444]"
                }`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  isLive ? "bg-[#10B981]" : "bg-[#EF4444]"
                }`}
              />
            </span>
            {isLive ? (
              <span className="hidden items-center gap-1 sm:inline-flex">
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                Ao vivo
              </span>
            ) : (
              <span className="hidden items-center gap-1 sm:inline-flex">
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                {isReconnecting ? "Reconectando..." : "Offline"}
              </span>
            )}
            <span className="sm:hidden">
              {isLive ? "Ao vivo" : isReconnecting ? "Reconectando" : "Offline"}
            </span>
          </div>

          {typeof somAtivo === "boolean" && onToggleSom && (
            <button
              type="button"
              onClick={onToggleSom}
              title={somAtivo ? "Silenciar alerta sonoro" : "Ativar alerta sonoro"}
              aria-label={somAtivo ? "Silenciar alerta sonoro" : "Ativar alerta sonoro"}
              className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors ${
                somAtivo
                  ? "border-blue-200 bg-blue-50 text-[#0070D6] hover:bg-blue-100"
                  : "border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200"
              }`}
            >
              {somAtivo ? (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            aria-label="Sair do MagaLift"
            className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </div>
    </header>
  );
}
