"use client";

import { useEffect, useRef, useState } from "react";
import { Client, type IMessage } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import type {
  OperadorStatusEvent,
  SolicitacaoEvent,
  WsConnectionState,
} from "@/types/magalift";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:8080/ws";
const TOPIC_OPERADOR_STATUS = "/topic/operador-status";
const TOPIC_SOLICITACOES = "/topic/solicitacoes";

export interface UseMagaliftSocketOptions {
  token: string | null;
  enabled?: boolean;
  onOperadorStatus?: (event: OperadorStatusEvent) => void;
  onSolicitacao?: (event: SolicitacaoEvent) => void;
  onReconnected?: () => void;
}

export interface UseMagaliftSocketResult {
  connectionState: WsConnectionState;
  isConnected: boolean;
}

export function useMagaliftSocket({
  token,
  enabled = true,
  onOperadorStatus,
  onSolicitacao,
  onReconnected,
}: UseMagaliftSocketOptions): UseMagaliftSocketResult {
  const [connectionState, setConnectionState] = useState<WsConnectionState>(
    enabled && token ? "CONNECTING" : "DISCONNECTED"
  );

  const onOperadorStatusRef = useRef(onOperadorStatus);
  const onSolicitacaoRef = useRef(onSolicitacao);
  const onReconnectedRef = useRef(onReconnected);
  const hasConnectedOnceRef = useRef(false);

  useEffect(() => {
    onOperadorStatusRef.current = onOperadorStatus;
  }, [onOperadorStatus]);

  useEffect(() => {
    onSolicitacaoRef.current = onSolicitacao;
  }, [onSolicitacao]);

  useEffect(() => {
    onReconnectedRef.current = onReconnected;
  }, [onReconnected]);

  useEffect(() => {
    if (!enabled || !token) {
      setConnectionState("DISCONNECTED");
      hasConnectedOnceRef.current = false;
      return;
    }

    setConnectionState("CONNECTING");
    hasConnectedOnceRef.current = false;

    const isNativeWs = WS_URL.startsWith("ws://") || WS_URL.startsWith("wss://");

    const client = new Client({
      ...(isNativeWs
        ? { brokerURL: WS_URL }
        : { webSocketFactory: () => new SockJS(WS_URL) }),
      connectHeaders: {
        Authorization: `Bearer ${token}`,
      },
      reconnectDelay: 3000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      debug: () => {
        // Silencia logs verbosos do STOMP no console de produção
      },
      onConnect: () => {
        const wasReconnect = hasConnectedOnceRef.current;
        hasConnectedOnceRef.current = true;
        setConnectionState("CONNECTED");

        client.subscribe(TOPIC_OPERADOR_STATUS, (message: IMessage) => {
          try {
            const payload = JSON.parse(message.body) as OperadorStatusEvent;
            onOperadorStatusRef.current?.(payload);
          } catch {
            // Ignora payload malformado
          }
        });

        client.subscribe(TOPIC_SOLICITACOES, (message: IMessage) => {
          try {
            const payload = JSON.parse(message.body) as SolicitacaoEvent;
            onSolicitacaoRef.current?.(payload);
          } catch {
            // Ignora payload malformado
          }
        });

        if (wasReconnect) {
          onReconnectedRef.current?.();
        }
      },
      onDisconnect: () => {
        setConnectionState("DISCONNECTED");
      },
      onWebSocketClose: () => {
        if (client.active) {
          setConnectionState("RECONNECTING");
        }
      },
      onWebSocketError: () => {
        if (client.active) {
          setConnectionState("RECONNECTING");
        }
      },
      onStompError: () => {
        if (client.active) {
          setConnectionState("RECONNECTING");
        }
      },
    });

    client.activate();

    return () => {
      void client.deactivate();
      setConnectionState("DISCONNECTED");
    };
  }, [token, enabled]);

  return {
    connectionState,
    isConnected: connectionState === "CONNECTED",
  };
}
