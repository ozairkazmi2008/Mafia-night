import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GameEngine, sanitizeText } from './server/gameEngine.ts';
import type { ClientMessage, ServerMessage } from './shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '16kb' }));

const engine = new GameEngine();

interface ClientConn {
  ws: WebSocket;
  playerId: string | null;
  roomCode: string | null;
  lastMsgWindow: number;
  msgCount: number;
}

const connections = new Map<WebSocket, ClientConn>();
const playerSockets = new Map<string, WebSocket>();

function sendTo(ws: WebSocket | undefined, msg: ServerMessage): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(msg));
}

function broadcastRoom(roomCode: string): void {
  const room = engine.getRoom(roomCode);
  if (!room) return;
  const pub = engine.buildRoomPublicState(room);
  for (const p of room.players.values()) {
    const ws = playerSockets.get(p.id);
    if (!ws || ws.readyState !== WebSocket.OPEN) continue;
    sendTo(ws, { type: 'room:updated', room: pub });
    const priv = engine.buildPrivateKnowledge(room, p);
    if (priv) {
      sendTo(ws, { type: 'private:updated', privateState: priv });
    }
  }
}

function sendPrivateState(roomCode: string, playerId: string): void {
  const room = engine.getRoom(roomCode);
  if (!room) return;
  const p = room.players.get(playerId);
  if (!p) return;
  const priv = engine.buildPrivateKnowledge(room, p);
  if (priv) {
    sendTo(playerSockets.get(playerId), { type: 'private:updated', privateState: priv });
  }
}

function broadcastPublicExcept(roomCode: string, exceptId: string, msg: ServerMessage): void {
  const room = engine.getRoom(roomCode);
  if (!room) return;
  for (const p of room.players.values()) {
    if (p.id === exceptId) continue;
    sendTo(playerSockets.get(p.id), msg);
  }
}

function broadcastAll(roomCode: string, msg: ServerMessage): void {
  const room = engine.getRoom(roomCode);
  if (!room) return;
  for (const p of room.players.values()) {
    sendTo(playerSockets.get(p.id), msg);
  }
}

// REST Endpoints (public metadata only — zero secret data ever exposed)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', game: 'Mafia Nights: The Circle' });
});

app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: engine.listLobbyRooms() });
});

app.post('/api/rooms', (req, res) => {
  const rawName = typeof req.body?.name === 'string' ? req.body.name : '';
  const name = sanitizeText(rawName, 40) || 'Blackwood Gathering';
  const room = engine.createRoom(name);
  res.status(201).json({ code: room.code, name: room.name });
});

// HTTP + WebSocket Server
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

wss.on('connection', (ws) => {
  const conn: ClientConn = {
    ws,
    playerId: null,
    roomCode: null,
    lastMsgWindow: Date.now(),
    msgCount: 0,
  };
  connections.set(ws, conn);

  ws.on('message', (rawBuf) => {
    // Simple per-connection rate limiter (max 60 msgs / sec)
    const now = Date.now();
    if (now - conn.lastMsgWindow > 1000) {
      conn.lastMsgWindow = now;
      conn.msgCount = 0;
    }
    conn.msgCount += 1;
    if (conn.msgCount > 60) {
      sendTo(ws, { type: 'error', error: { code: 'RATE_LIMIT', message: 'Too many requests.' } });
      return;
    }

    let msg: ClientMessage;
    try {
      msg = JSON.parse(rawBuf.toString('utf8')) as ClientMessage;
    } catch {
      sendTo(ws, { type: 'error', error: { code: 'BAD_JSON', message: 'Malformed payload.' } });
      return;
    }

    if (msg.type === 'ping') {
      sendTo(ws, { type: 'pong' });
      return;
    }

    if (msg.type === 'room:join') {
      if (conn.playerId && conn.roomCode) {
        const oldRoom = engine.getRoom(conn.roomCode);
        if (oldRoom) engine.leaveRoom(oldRoom, conn.playerId);
        playerSockets.delete(conn.playerId);
      }
      const res = engine.joinRoom(String(msg.roomCode || ''), String(msg.name || ''), msg.characterId);
      if (!res.ok) {
        sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        return;
      }
      const { room, player } = res.value;
      conn.playerId = player.id;
      conn.roomCode = room.code;
      playerSockets.set(player.id, ws);
      sendTo(ws, { type: 'auth:session', token: player.token, selfId: player.id, roomCode: room.code });
      sendTo(ws, { type: 'snapshot', data: engine.buildSnapshot(room, player) });
      broadcastRoom(room.code);
      return;
    }

    if (msg.type === 'auth:reconnect') {
      const res = engine.reconnect(String(msg.roomCode || ''), String(msg.token || ''));
      if (!res.ok) {
        sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        return;
      }
      const { room, player } = res.value;
      // Prevent duplicate active sessions by closing previous socket for this player
      const existing = playerSockets.get(player.id);
      if (existing && existing !== ws && existing.readyState === WebSocket.OPEN) {
        existing.close(4001, 'Session replaced by reconnect');
      }
      conn.playerId = player.id;
      conn.roomCode = room.code;
      playerSockets.set(player.id, ws);
      sendTo(ws, { type: 'auth:session', token: player.token, selfId: player.id, roomCode: room.code });
      sendTo(ws, { type: 'snapshot', data: engine.buildSnapshot(room, player) });
      broadcastRoom(room.code);
      return;
    }

    // All subsequent events require authenticated session inside a room
    if (!conn.playerId || !conn.roomCode) {
      sendTo(ws, { type: 'error', error: { code: 'UNAUTHENTICATED', message: 'Join a room first.' } });
      return;
    }
    const room = engine.getRoom(conn.roomCode);
    if (!room) {
      sendTo(ws, { type: 'error', error: { code: 'ROOM_NOT_FOUND', message: 'Room no longer exists.' } });
      return;
    }

    switch (msg.type) {
      case 'room:leave': {
        const code = room.code;
        engine.leaveRoom(room, conn.playerId);
        playerSockets.delete(conn.playerId);
        conn.playerId = null;
        conn.roomCode = null;
        broadcastRoom(code);
        break;
      }
      case 'room:select_character': {
        const res = engine.selectCharacter(room, conn.playerId, String(msg.characterId));
        if (!res.ok) sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        else broadcastRoom(room.code);
        break;
      }
      case 'room:set_ready': {
        const res = engine.setReady(room, conn.playerId, Boolean(msg.ready));
        if (!res.ok) sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        else broadcastRoom(room.code);
        break;
      }
      case 'room:start_match': {
        const res = engine.startMatch(room, conn.playerId);
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          broadcastRoom(room.code);
        }
        break;
      }
      case 'room:return_lobby': {
        const res = engine.returnToLobby(room, conn.playerId);
        if (!res.ok) sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        else broadcastRoom(room.code);
        break;
      }
      case 'intro:skip': {
        engine.skipIntro(room, conn.playerId);
        broadcastRoom(room.code);
        break;
      }
      case 'move:update': {
        const moved = engine.updateMove(room, conn.playerId, msg.x, msg.y, msg.z, msg.yaw, msg.anim);
        if (moved) {
          broadcastPublicExcept(room.code, conn.playerId, {
            type: 'player:moved',
            playerId: conn.playerId,
            transform: { x: moved.x, y: moved.y, z: moved.z, yaw: moved.yaw, anim: moved.anim },
            currentRoom: moved.currentRoom,
          });
        }
        break;
      }
      case 'door:toggle': {
        const res = engine.toggleDoor(room, conn.playerId, String(msg.doorId));
        if (!res.ok) sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        else broadcastAll(room.code, { type: 'door:updated', door: res.value });
        break;
      }
      case 'mission:complete': {
        const res = engine.completeMission(room, conn.playerId, String(msg.missionId));
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          sendTo(ws, {
            type: 'notification',
            level: 'info',
            title: 'Objective Complete',
            body: `${res.value.mission.title} recorded.`,
          });
          if (res.value.archiveJustUnlocked) {
            broadcastAll(room.code, {
              type: 'notification',
              level: 'urgent',
              title: 'Vault Seal Released',
              body: 'The Restricted Basement Archive is now accessible north of the Council Room.',
            });
          }
          broadcastRoom(room.code);
        }
        break;
      }
      case 'chat:send': {
        const res = engine.sendChat(room, conn.playerId, msg.channel, String(msg.text || ''), msg.recipientId, msg.topic);
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          for (const rid of res.value.recipientIds) {
            sendTo(playerSockets.get(rid), { type: 'chat:message', message: res.value.message });
          }
        }
        break;
      }
      case 'recruitment:invite': {
        const res = engine.inviteRecruitment(room, conn.playerId, String(msg.targetPlayerId), String(msg.message || ''));
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          sendPrivateState(room.code, conn.playerId);
          sendPrivateState(room.code, res.value.toPlayerId);
          sendTo(playerSockets.get(res.value.toPlayerId), {
            type: 'notification',
            level: 'urgent',
            title: 'Private Invitation',
            body: `${res.value.fromPlayerName} extended a confidential recruitment offer.`,
          });
        }
        break;
      }
      case 'recruitment:respond': {
        const res = engine.respondRecruitment(room, conn.playerId, String(msg.offerId), Boolean(msg.accept));
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          // Update ONLY authorized Resistance members + respondent (never alert The Circle)
          for (const p of room.players.values()) {
            if (p.faction === 'resistance' || p.id === conn.playerId) {
              sendPrivateState(room.code, p.id);
            }
          }
          sendTo(playerSockets.get(res.value.offer.fromPlayerId), {
            type: 'notification',
            level: res.value.joinedResistance ? 'info' : 'warning',
            title: res.value.joinedResistance ? 'Recruitment Accepted' : 'Recruitment Declined',
            body: res.value.joinedResistance
              ? `${res.value.offer.toPlayerName} joined the Resistance channel.`
              : `${res.value.offer.toPlayerName} declined the offer privately.`,
          });
        }
        break;
      }
      case 'recruitment:eliminate_refuser': {
        const res = engine.eliminateRefusingIndependent(room, conn.playerId, String(msg.targetPlayerId));
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          broadcastAll(room.code, {
            type: 'elimination:sequence',
            playerId: msg.targetPlayerId,
            playerName: res.value.targetName,
            reason: 'Quietly escorted from the estate',
          });
          broadcastRoom(room.code);
        }
        break;
      }
      case 'capture:initiate': {
        const res = engine.initiateCapture(room, conn.playerId, String(msg.targetPlayerId));
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else if (!res.value.triggered) {
          sendTo(ws, {
            type: 'notification',
            level: 'info',
            title: 'Inquiry Inconclusive',
            body: 'No grounds were found to detain this guest.',
          });
        } else {
          broadcastRoom(room.code);
        }
        break;
      }
      case 'capture:respond': {
        const res = engine.respondCapture(room, conn.playerId, String(msg.eventId), msg.choice);
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          broadcastRoom(room.code);
        }
        break;
      }
      case 'capture:circle_vote': {
        const capTarget = room.activeCapture
          ? { id: room.activeCapture.capturedPlayerId, name: room.activeCapture.capturedPlayerName }
          : null;
        const res = engine.voteCaptureDecision(room, conn.playerId, String(msg.eventId), msg.decision);
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          if (res.value.resolved && res.value.outcome === 'reject' && capTarget) {
            broadcastAll(room.code, {
              type: 'elimination:sequence',
              playerId: capTarget.id,
              playerName: capTarget.name,
              reason: 'Removed following Circle inquiry',
            });
          }
          broadcastRoom(room.code);
        }
        break;
      }
      case 'meeting:call': {
        const res = engine.callMeeting(room, conn.playerId, String(msg.reason || ''));
        if (!res.ok) sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        else broadcastRoom(room.code);
        break;
      }
      case 'meeting:accuse': {
        const res = engine.addAccusation(room, conn.playerId, String(msg.targetPlayerId), String(msg.note || ''));
        if (!res.ok) sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        else broadcastRoom(room.code);
        break;
      }
      case 'meeting:vote': {
        const res = engine.castVote(room, conn.playerId, msg.targetPlayerId);
        if (!res.ok) {
          sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        } else {
          if (res.value.allVoted && room.meeting?.result?.eliminatedPlayerId && room.meeting.result.eliminatedPlayerName) {
            broadcastAll(room.code, {
              type: 'elimination:sequence',
              playerId: room.meeting.result.eliminatedPlayerId,
              playerName: room.meeting.result.eliminatedPlayerName,
              reason: 'Removed by Council Vote',
            });
          }
          broadcastRoom(room.code);
        }
        break;
      }
      case 'player:confess_faction': {
        const res = engine.confessFaction(room, conn.playerId, msg.recipientId);
        if (!res.ok) sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        else broadcastRoom(room.code);
        break;
      }
      case 'seat:toggle': {
        const res = engine.toggleSeat(room, conn.playerId, msg.seatIndex);
        if (!res.ok) sendTo(ws, { type: 'error', error: { code: res.code, message: res.message } });
        else broadcastRoom(room.code);
        break;
      }
      case 'interact:object': {
        // Light server ack for non-mission environmental interactions
        break;
      }
    }
  });

  ws.on('close', () => {
    connections.delete(ws);
    if (conn.playerId && conn.roomCode) {
      if (playerSockets.get(conn.playerId) === ws) {
        playerSockets.delete(conn.playerId);
      }
      const room = engine.getRoom(conn.roomCode);
      if (room) {
        engine.markDisconnected(room, conn.playerId);
        broadcastRoom(room.code);
      }
    }
  });
});

// 1 Hz authoritative game timer loop
setInterval(() => {
  for (const room of engine.rooms.values()) {
    const tickRes = engine.tick(room);
    if (tickRes.eliminated) {
      broadcastAll(room.code, {
        type: 'elimination:sequence',
        ...tickRes.eliminated,
      });
    }
    if (tickRes.stateChanged) {
      broadcastRoom(room.code);
    }
  }
}, 1000);

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    const srcAssets = path.resolve(distDir, 'src/assets');
    if (fs.existsSync(srcAssets)) {
      app.use('/src/assets', express.static(srcAssets));
    }
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Mafia Nights: The Circle server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
