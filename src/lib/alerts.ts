let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioCtx) {
    return null;
  }

  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

/**
 * Emite um bipe duplo agudo de alta clareza (Web Audio API) e vibração háptica
 * para alertar o operador de empilhadeira sobre um novo pedido no mezanino.
 */
export function dispararAlertaNovoPedido(somAtivo = true): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate([220, 90, 220, 90, 300]);
    } catch {
      // Ignora em navegadores que bloqueiam vibração sem gesto prévio
    }
  }

  if (!somAtivo) {
    return;
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }

    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const agora = ctx.currentTime;
    const notas = [
      { freq: 880, inicio: agora, duracao: 0.16 },
      { freq: 1174.66, inicio: agora + 0.2, duracao: 0.24 },
    ];

    for (const nota of notas) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(nota.freq, nota.inicio);

      gain.gain.setValueAtTime(0.001, nota.inicio);
      gain.gain.exponentialRampToValueAtTime(0.35, nota.inicio + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, nota.inicio + nota.duracao);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(nota.inicio);
      osc.stop(nota.inicio + nota.duracao + 0.02);
    }
  } catch {
    // Política de autoplay pode bloquear antes da primeira interação do operador
  }
}

export function formatarTempoDecorrido(isoTimestamp: string, agoraMs: number): string {
  const criadoMs = Date.parse(isoTimestamp);
  if (Number.isNaN(criadoMs)) {
    return "agora";
  }

  const diffSeg = Math.max(0, Math.floor((agoraMs - criadoMs) / 1000));
  if (diffSeg < 30) {
    return "agora há pouco";
  }
  if (diffSeg < 60) {
    return `há ${diffSeg}s`;
  }

  const diffMin = Math.floor(diffSeg / 60);
  if (diffMin < 60) {
    return `há ${diffMin} min`;
  }

  const horas = Math.floor(diffMin / 60);
  const minRestantes = diffMin % 60;
  return minRestantes > 0 ? `há ${horas}h ${minRestantes}m` : `há ${horas}h`;
}

export function formatarHorarioLocal(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return "--:--";
  }
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
