import { roomStore } from '../store/roomStore';
import { fetchRoom } from './api';
import type { ShapeV1, BehaviorV1, PortalV1 } from '@mowo/common';
import { toast } from '../store/toastStore';

type MessageHandler = (msg: Record<string, unknown>) => void;

const BACKOFF_STEPS = [1000, 2000, 4000, 8000];

export class WsClient {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private handlers = new Map<string, MessageHandler[]>();
  private destroyed = false;
  private currentVersionNo = 0;
  private isOffline = false;

  constructor(url: string) {
    this.url = url;
  }

  connect(): void {
    if (this.destroyed) return;
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      if (this.isOffline) {
        toast.success('已恢复网络连接！');
        this.isOffline = false;
      }
      this.reconnectAttempt = 0;
    };

    this.ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as Record<string, unknown>;
        this.dispatch(msg);
      } catch { /* ignore malformed */ }
    };

    this.ws.onclose = () => {
      if (this.destroyed) return;
      if (!this.isOffline) {
        toast.error('您已断开连接，正在尝试重连...');
        this.isOffline = true;
      }
      // Auto-reconnect with exponential backoff
      const delay = BACKOFF_STEPS[Math.min(this.reconnectAttempt, BACKOFF_STEPS.length - 1)];
      this.reconnectAttempt++;
      this.reconnectTimer = setTimeout(() => this.connect(), delay);
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  send(msg: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  on(type: string, handler: MessageHandler): () => void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler);
    this.handlers.set(type, list);
    return () => {
      const arr = this.handlers.get(type);
      if (arr) this.handlers.set(type, arr.filter((h) => h !== handler));
    };
  }

  /** Set current room version for stale-check on reconnect */
  setVersionNo(versionNo: number): void {
    this.currentVersionNo = versionNo;
  }

  destroy(): void {
    this.destroyed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
    this.handlers.clear();
  }

  private dispatch(msg: Record<string, unknown>): void {
    const type = msg.type as string;
    if (!type) return;

    // Built-in: room.published version check
    if (type === 'room.published') {
      this.handleRoomPublished(msg);
    }

    const handlers = this.handlers.get(type) ?? [];
    for (const h of handlers) h(msg);
  }

  /** room.published handler: compare versionNo, refetch if newer */
  private async handleRoomPublished(msg: Record<string, unknown>): Promise<void> {
    const newVersion = msg.versionNo as number;
    if (newVersion <= this.currentVersionNo) return;

    const roomId = msg.roomId as string;
    if (!roomId) return;

    try {
      const data = await fetchRoom(roomId, 'published');
      const room = data.room as Record<string, unknown>;
      const snapshot = room.snapshot as { shapes?: ShapeV1[]; behaviors?: BehaviorV1[]; portals?: PortalV1[] } | null;

      // Atomic state replacement
      roomStore.getState().setRoom({
        shapes: snapshot?.shapes ?? [],
        behaviors: snapshot?.behaviors ?? [],
        portals: snapshot?.portals ?? [],
        publishedVersionNo: newVersion,
      });

      this.currentVersionNo = newVersion;
    } catch {
      // Will retry on next notification
    }
  }
}

/** Create a WsClient pointing to the backend */
export function createWsClient(): WsClient {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  return new WsClient(`${protocol}//${host}/v1/ws`);
}
