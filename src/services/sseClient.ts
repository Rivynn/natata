import { ENV } from '@/constants/env';
import { tokenStorage } from '@/services/tokenStorage';

export interface SseEventHandlerMap {
  [eventName: string]: (data: string) => void;
}

export interface SseSubscription {
  close: () => void;
}

/**
 * Pure-JS SSE (Server-Sent Events) client berbasis XMLHttpRequest streaming.
 * 100% kompatibel dengan Expo Go (Android & iOS) tanpa modul native tambahan.
 */
export function subscribeSseStream(
  path: string,
  handlers: SseEventHandlerMap,
  options?: {
    onOpen?: () => void;
    onError?: () => void;
    reconnectMs?: number;
  }
): SseSubscription {
  let closed = false;
  let xhr: XMLHttpRequest | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  const reconnectMs = options?.reconnectMs ?? 3000;

  const fullUrl = path.startsWith('http')
    ? path
    : `${ENV.API_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;

  const connect = async () => {
    if (closed) return;
    const token = await tokenStorage.getToken();
    if (closed) return;

    const req = new XMLHttpRequest();
    xhr = req;
    let cursor = 0;
    let buffer = '';

    req.open('GET', fullUrl, true);
    req.setRequestHeader('Accept', 'text/event-stream');
    req.setRequestHeader('Cache-Control', 'no-cache');
    if (token) {
      req.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    const flushBuffer = () => {
      const normalized = buffer.replace(/\r\n/g, '\n');
      const blocks = normalized.split('\n\n');
      buffer = blocks.pop() ?? '';

      for (const block of blocks) {
        if (!block.trim()) continue;
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const rawLine of block.split('\n')) {
          if (rawLine.startsWith(':')) continue;
          if (rawLine.startsWith('event:')) {
            eventName = rawLine.slice(6).trim() || 'message';
          } else if (rawLine.startsWith('data:')) {
            dataLines.push(rawLine.slice(5).trimStart());
          }
        }
        if (dataLines.length > 0) {
          const payload = dataLines.join('\n');
          handlers[eventName]?.(payload);
          handlers['*']?.(payload);
        }
      }
    };

    req.onreadystatechange = () => {
      if (closed) return;
      if (req.readyState === 2 && req.status >= 200 && req.status < 300) {
        options?.onOpen?.();
      }
    };

    req.onprogress = () => {
      if (closed) return;
      const text = req.responseText || '';
      if (text.length > cursor) {
        buffer += text.slice(cursor);
        cursor = text.length;
        flushBuffer();
      }
    };

    const scheduleReconnect = () => {
      if (closed) return;
      options?.onError?.();
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        void connect();
      }, reconnectMs);
    };

    req.onerror = scheduleReconnect;
    req.onload = scheduleReconnect;

    try {
      req.send();
    } catch {
      scheduleReconnect();
    }
  };

  void connect();

  return {
    close: () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        xhr?.abort();
      } catch {
        // Abaikan
      }
      xhr = null;
    },
  };
}
