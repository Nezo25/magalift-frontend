"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  PackageCheck,
  UserRound,
} from "lucide-react";
import { getHomeRouteForRole, useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const { session, isHydrated, login } = useAuth();

  const [matricula, setMatricula] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (isHydrated && session) {
      router.replace(getHomeRouteForRole(session.role));
    }
  }, [isHydrated, session, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErro(null);

    const matriculaLimpa = matricula.trim().toUpperCase();
    if (!matriculaLimpa || !senha) {
      setErro("Informe sua matrícula e senha/PIN para entrar.");
      return;
    }

    setCarregando(true);
    try {
      await login({ matricula: matriculaLimpa, senha });
    } catch (err) {
      if (err instanceof ApiError) {
        setErro(err.message);
      } else {
        setErro("Não foi possível realizar o login. Tente novamente.");
      }
      setCarregando(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6F9] px-4 py-8">
      <div className="w-full max-w-md">
        {/* Identidade MagaLift */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0086FF] text-white shadow-md">
            <PackageCheck className="h-9 w-9" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900">
            Maga<span className="text-[#0086FF]">Lift</span>
          </h1>
          <p className="mt-1 text-sm font-semibold text-slate-600">
            Central de Movimentação — Mezanino &amp; Empilhadeira
          </p>
        </div>

        {/* Card de Autenticação */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-extrabold text-slate-900">
            Acesso por Matrícula
          </h2>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Identifique-se para abrir seu painel operacional.
          </p>

          {erro && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-[#FEF2F2] p-4 text-sm font-bold text-red-800"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" aria-hidden="true" />
              <span>{erro}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label
                htmlFor="matricula"
                className="mb-2 block text-sm font-extrabold uppercase tracking-wide text-slate-700"
              >
                Matrícula
              </label>
              <div className="relative">
                <UserRound
                  className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="matricula"
                  name="matricula"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="characters"
                  placeholder="Ex: MOV001 ou OP001"
                  value={matricula}
                  onChange={(e) => setMatricula(e.target.value.toUpperCase())}
                  disabled={carregando}
                  className="h-14 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 pl-12 pr-4 font-mono text-lg font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:border-[#0086FF] focus:bg-white focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="senha"
                className="mb-2 block text-sm font-extrabold uppercase tracking-wide text-slate-700"
              >
                Senha / PIN
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="senha"
                  name="senha"
                  type={mostrarSenha ? "text" : "password"}
                  autoComplete="current-password"
                  inputMode="numeric"
                  placeholder="Digite sua senha ou PIN"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  disabled={carregando}
                  className="h-14 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 pl-12 pr-14 text-lg font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:border-[#0086FF] focus:bg-white focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((prev) => !prev)}
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                >
                  {mostrarSenha ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={carregando}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#0086FF] px-6 text-lg font-extrabold text-white shadow-sm transition-colors hover:bg-[#0070D6] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {carregando ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                  Autenticando...
                </>
              ) : (
                "Entrar no MagaLift"
              )}
            </button>
          </form>
        </section>

        <p className="mt-5 text-center text-xs font-semibold text-slate-500">
          MagaLift WMS • Operação de Mezanino em Tempo Real
        </p>
      </div>
    </main>
  );
}
