import { ENV } from '@/constants/env';
import { apiClient } from '@/services/apiClient';
import { tokenStorage } from '@/services/tokenStorage';
import type { ApiResponse } from '@/types/api.types';

export type RealtimeMessage = {
  type: string;
  [key: string]: unknown;
};

type MessageListener = (msg: RealtimeMessage) => void;
type StatusListener = (connected: boolean) => void;

function deriveFallbackWsBase(): string {
  const apiUrl = ENV.API_URL.replace(/\/+$/, '');
  const origin = apiUrl.replace(/\/api$/i, '');

  try {
    const parsed = new URL(origin);
    const isHttps = parsed.protocol === 'https:';
    const wsProto = isHttps ? 'wss:' : 'ws:';

    // Production domain (HTTPS / Nginx proxy /ws -> 127.0.0.1:3001/ws)
    if (isHttps) {
      return `${wsProto}//${parsed.host}/ws`;
    }

    // Local development (Next.js di 3000/3002, WebSocket server default di port 3001)
    return `${wsProto}//${parsed.hostname}:3001/ws`;
  } catch {
    return 'wss://natasyadvn.my.id/ws';
  }
}

class DiskopRealtimeSocket {
  private ws: WebSocket | null = null;
  private listeners = new Set<MessageListener>();
  private statusListeners = new Set<StatusListener>();
  private closedByUser = true;
  private connecting = false;
  private retryCount = 0;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connected = false;

  isConnected(): boolean {
    return this.connected && this.ws?.readyState === WebSocket.OPEN;
  }

  private setConnected(next: boolean) {
    if (this.connected === next) return;
    this.connected = next;
    this.statusListeners.forEach(fn => {
      try {
        fn(next);
      } catch {
        // Abaikan error listener
      }
    });
  }

  private async resolveWsUrl(): Promise<string | null> {
    const storedToken = await tokenStorage.getToken();
    if (!storedToken) return null;

    // Prioritas 1: ambil wsUrl & token resmi dari endpoint GET /api/realtime/ws-token
    try {
      const res = await apiClient.get<
        ApiResponse<{ wsUrl?: string; token?: string; userId?: string }>
      >('/realtime/ws-token');
      const d = res.data?.data;
      if (res.data?.success && d?.wsUrl) {
        let resolvedUrl = d.wsUrl;
        // Jika server mengembalikan localhost / 127.0.0.1 tapi device pakai IP LAN, ganti host agar HP bisa konek
        try {
          const wsParsed = new URL(resolvedUrl);
          const apiParsed = new URL(ENV.API_URL);
          if (
            (wsParsed.hostname === 'localhost' || wsParsed.hostname === '127.0.0.1') &&
            apiParsed.hostname !== 'localhost' &&
            apiParsed.hostname !== '127.0.0.1'
          ) {
            wsParsed.hostname = apiParsed.hostname;
            resolvedUrl = wsParsed.toString();
          }
        } catch {
          // Abaikan jika URL tidak standar
        }

        const tokenToUse = d.token || storedToken;
        if (resolvedUrl.includes('token=')) {
          return resolvedUrl;
        }
        const sep = resolvedUrl.includes('?') ? '&' : '?';
        return `${resolvedUrl}${sep}token=${encodeURIComponent(tokenToUse)}`;
      }
    } catch {
      // Fallback ke derivasi URL otomatis bila endpoint belum tersedia
    }

    const base = deriveFallbackWsBase();
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}token=${encodeURIComponent(storedToken)}`;
  }

  async connect(): Promise<void> {
    this.closedByUser = false;
    if (this.connecting || this.isConnected()) return;

    this.connecting = true;
    try {
      const url = await this.resolveWsUrl();
      if (!url || this.closedByUser) {
        this.connecting = false;
        return;
      }

      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connecting = false;
        this.retryCount = 0;
        this.setConnected(true);
        if (this.pingTimer) clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => {
          this.send({ type: 'ping' });
        }, 20_000);
      };

      ws.onmessage = ev => {
        try {
          const parsed = JSON.parse(String(ev.data)) as RealtimeMessage;
          if (!parsed || typeof parsed !== 'object') return;
          this.listeners.forEach(fn => {
            try {
              fn(parsed);
            } catch {
              // Abaikan error satu listener agar tidak mengganggu yang lain
            }
          });
        } catch {
          // Abaikan payload non-JSON
        }
      };

      ws.onerror = () => {
        // Biarkan onclose menangani reconnect
      };

      ws.onclose = ev => {
        this.connecting = false;
        this.setConnected(false);
        if (this.pingTimer) {
          clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.ws === ws) {
          this.ws = null;
        }
        if (!this.closedByUser && ev.code !== 4001) {
          this.retryCount += 1;
          const delay = Math.min(
            15_000,
            1200 * Math.pow(1.6, Math.min(this.retryCount, 6))
          );
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => {
            void this.connect();
          }, delay);
        }
      };
    } catch {
      this.connecting = false;
      this.setConnected(false);
    }
  }

  send(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  subscribe(fn: MessageListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  subscribeStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    fn(this.isConnected());
    return () => {
      this.statusListeners.delete(fn);
    };
  }

  disconnect(): void {
    this.closedByUser = true;
    this.connecting = false;
    this.setConnected(false);
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    try {
      this.ws?.close(1000);
    } catch {
      // Abaikan
    }
    this.ws = null;
  }
}

export const realtimeSocket = new DiskopRealtimeSocket();
