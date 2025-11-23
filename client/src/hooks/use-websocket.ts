import { useEffect, useRef, useState } from "react";

interface WebSocketMessage {
  type: string;
  data?: any;
  message?: string;
  timestamp?: number;
}

export function useWebSocket(url: string, onMessage?: (message: WebSocketMessage) => void) {
  const [connected, setConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const ws = useRef<WebSocket | null>(null);
  const reconnectTimeout = useRef<NodeJS.Timeout | null>(null);
  const heartbeatInterval = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;

  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}${url}`;
    let mounted = true;

    const connect = () => {
      if (!mounted) return;
      if (reconnectAttempts.current >= maxReconnectAttempts) {
        console.log("[WebSocket] Max reconnection attempts reached");
        return;
      }

      try {
        ws.current = new WebSocket(wsUrl);

        ws.current.onopen = () => {
          console.log("[WebSocket] Connected to", wsUrl);
          setConnected(true);
          reconnectAttempts.current = 0;

          // Start heartbeat
          heartbeatInterval.current = setInterval(() => {
            if (ws.current?.readyState === WebSocket.OPEN) {
              ws.current.send(JSON.stringify({ type: 'ping' }));
            }
          }, 30000); // Ping every 30 seconds
        };

        ws.current.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data);
            setLastMessage(message);
            if (message.type !== 'pong') {
              onMessage?.(message);
            }
          } catch (error) {
            console.error("[WebSocket] Error parsing message:", error);
          }
        };

        ws.current.onclose = () => {
          console.log("[WebSocket] Disconnected");
          setConnected(false);

          if (heartbeatInterval.current) {
            clearInterval(heartbeatInterval.current);
          }

          // Exponential backoff: 1s, 2s, 4s, 8s, 16s
          const backoffTime = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 16000);
          reconnectAttempts.current++;

          reconnectTimeout.current = setTimeout(() => {
            console.log(`[WebSocket] Attempting to reconnect... (attempt ${reconnectAttempts.current}/${maxReconnectAttempts})`);
            connect();
          }, backoffTime);
        };

        ws.current.onerror = (error) => {
          console.error("[WebSocket] Error:", error);
        };
      } catch (error) {
        console.error("[WebSocket] Connection error:", error);
        setConnected(false);
      }
    };

    connect();

    return () => {
      mounted = false;
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }
      if (heartbeatInterval.current) {
        clearInterval(heartbeatInterval.current);
      }
      if (ws.current) {
        ws.current.close();
      }
    };
  }, [url]);

  const sendMessage = (message: any) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message));
    } else {
      console.warn("[WebSocket] Cannot send message - not connected");
    }
  };

  return { connected, lastMessage, sendMessage };
}
