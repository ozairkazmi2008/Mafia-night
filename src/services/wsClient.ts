import type { ClientMessage, GamePhase, ServerMessage } from '../../shared/types';

export interface PublicRoomSummary {
  code: string;
  name: string;
  playerCount: number;
  maxPlayers: number;
  phase: GamePhase;
}

export class GameWsClient {
  private ws: WebSocket | null = null;
  private onMessage: (msg: ServerMessage) => void;
  private onStatus: (connected: boolean) => void;
  private sessionToken: string | null = null;
  private currentRoomCode: string | null = null;
  private reconnectTimer: number | null = null;
  private manualClose = false;
  private pendingQueue: ClientMessage[] = [];

  constructor(onMessage: (msg: ServerMessage) => void, onStatus: (connected: boolean) => void) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
  }

  setSession(token: string, roomCode: string): void {
    this.sessionToken = token;
    this.currentRoomCode = roomCode;
  }

  clearSession(): void {
    this.sessionToken = null;
    this.currentRoomCode = null;
  }

  connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manualClose = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.onStatus(true);
      if (this.sessionToken && this.currentRoomCode) {
        this.sendRaw({ type: 'auth:reconnect', token: this.sessionToken, roomCode: this.currentRoomCode });
      }
      while (this.pendingQueue.length > 0) {
        const queued = this.pendingQueue.shift()!;
        this.sendRaw(queued);
      }
    };

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(String(ev.data)) as ServerMessage;
        this.onMessage(data);
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = () => {
      this.onStatus(false);
      this.ws = null;
      if (!this.manualClose && this.sessionToken && this.currentRoomCode) {
        this.reconnectTimer = window.setTimeout(() => this.connect(), 1800);
      }
    };

    ws.onerror = () => {
      // handled in onclose
    };
  }

  send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendRaw(msg);
    } else {
      if (msg.type !== 'move:update') {
        this.pendingQueue.push(msg);
      }
      this.connect();
    }
  }

  private sendRaw(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  disconnect(): void {
    this.manualClose = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}

export async function fetchRooms(): Promise<PublicRoomSummary[]> {
  const res = await fetch('/api/rooms');
  if (!res.ok) throw new Error('Unable to fetch rooms');
  const data = (await res.json()) as { rooms: PublicRoomSummary[] };
  return data.rooms ?? [];
}

export async function createPrivateRoom(name: string): Promise<{ code: string; name: string }> {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error('Unable to create room');
  return (await res.json()) as { code: string; name: string };
}
