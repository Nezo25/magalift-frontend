"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getHomeRouteForRole, useAuth } from "@/contexts/AuthContext";

export default function HomePage() {
  const router = useRouter();
  const { session, isHydrated } = useAuth();

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    if (session) {
      router.replace(getHomeRouteForRole(session.role));
    } else {
      router.replace("/login");
    }
  }, [isHydrated, session, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F4F6F9] p-6">
      <div className="flex flex-col items-center gap-3 text-slate-600">
        <Loader2 className="h-9 w-9 animate-spin text-[#0086FF]" aria-hidden="true" />
        <p className="text-sm font-bold">Carregando MagaLift...</p>
      </div>
    </main>
  );
}
