import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'http';
import type { FastifyInstance } from 'fastify';
import { nanoid } from 'nanoid';
import { redis, userConnectionsKey } from '../lib/redis.js';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../lib/session.js';
import { db, schema } from '../db/index.js';
import { eq, and, isNull, gt } from 'drizzle-orm';

import { handleRoomJoin, handleCursorUpdate, leaveRoom, cleanupPresence, initPresenceSubscriber, startGhostCleanup } from './presence.js';

const MAX_CONNECTIONS_PER_USER = 3;
const MAX_MESSAGE_BYTES = 4096;
const HEARTBEAT_INTERVAL_MS = 25_000;
const HEARTBEAT_TIMEOUT_MS = HEARTBEAT_INTERVAL_MS * 2 + 5_000; // 2 missed pongs
const SLOW_CONSUMER_TIMEOUT_MS = 30_000;

interface ClientConnection {
  ws: WebSocket;
  connectionId: string;
  userId: string;
  handle: string;
  displayName: string;
  avatarPngUrl: string | null;
  currentRoomId: string | null;
  alive: boolean;
  sendBuffer: number;
}

const connections = new Map<string, ClientConnection>();

export function setupWebSocket(app: FastifyInstance) {
  const wss = new WebSocketServer({ noServer: true });

  app.server.on('upgrade', async (req: IncomingMessage, socket, head) => {
    if (req.url !== '/v1/ws') {
      socket.destroy();
      return;
    }

    // Authenticate via session cookie
    const cookieHeader = req.headers.cookie ?? '';
    const token =
      parseCookie(cookieHeader, SESSION_COOKIE_NAME) ??
      parseCookie(cookieHeader, '__Host-mowo_session') ??
      parseCookie(cookieHeader, 'mowo_session');
    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const tokenHash = hashSessionToken(token);
    const [session] = await db.select()
      .from(schema.userSessions)
      .where(and(
        eq(schema.userSessions.tokenHash, tokenHash),
        isNull(schema.userSessions.revokedAt),
        gt(schema.userSessions.expiresAt, new Date()),
      ))
      .limit(1);

    if (!session) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const [user] = await db.select({
      handle: schema.users.handle,
      displayName: schema.users.displayName,
      avatarPngUrl: schema.users.avatarPngUrl,
    })
      .from(schema.users)
      .where(eq(schema.users.id, session.userId))
      .limit(1);

    if (!user) {
      socket.destroy();
      return;
    }

    // Connection limit: evict oldest if at max (using ZSET for reliable ordering)
    const connKey = userConnectionsKey(session.userId);
    const connectionCount = await redis.zcard(connKey);
    if (connectionCount >= MAX_CONNECTIONS_PER_USER) {
      // ZRANGEBYSCORE returns oldest first (sorted by timestamp score)
      const oldest = await redis.zrange(connKey, 0, 0);
      if (oldest.length > 0) {
        const oldestId = oldest[0];
        const oldestClient = connections.get(oldestId);
        if (oldestClient) {
          oldestClient.ws.close(4409, 'Connection limit exceeded');
          cleanupConnection(oldestId);
        } else {
          // Remote connection: just remove from ZSET
          await redis.zrem(connKey, oldestId);
        }
      }
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      const connectionId = nanoid();
      const client: ClientConnection = {
        ws,
        connectionId,
        userId: session.userId,
        handle: user.handle,
        displayName: user.displayName,
        avatarPngUrl: user.avatarPngUrl,
        currentRoomId: null,
        alive: true,
        sendBuffer: 0,
      };
      connections.set(connectionId, client);
      redis.zadd(connKey, Date.now(), connectionId);

      sendMessage(client, { type: 'hello.ack', connectionId });
      setupClientHandlers(client);
    });
  });

  // Heartbeat interval
  setInterval(() => {
    for (const [id, client] of connections) {
      if (!client.alive) {
        client.ws.terminate();
        cleanupConnection(id);
        continue;
      }
      client.alive = false;
      client.ws.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);

  // Initialize presence system
  initPresenceSubscriber();
  startGhostCleanup();

  return wss;
}

function setupClientHandlers(client: ClientConnection) {
  client.ws.on('pong', () => {
    client.alive = true;
  });

  client.ws.on('message', (data) => {
    if (Buffer.byteLength(data as Buffer) > MAX_MESSAGE_BYTES) {
      sendMessage(client, { type: 'error', message: 'Message too large' });
      return;
    }

    let msg: { type: string; [key: string]: unknown };
    try {
      msg = JSON.parse(data.toString());
    } catch {
      sendMessage(client, { type: 'error', message: 'Invalid JSON' });
      return;
    }

    handleMessage(client, msg);
  });

  client.ws.on('close', () => {
    cleanupConnection(client.connectionId);
  });

  client.ws.on('error', () => {
    cleanupConnection(client.connectionId);
  });

  // 5s join timeout
  setTimeout(() => {
    if (client.currentRoomId === null && connections.has(client.connectionId)) {
      client.ws.close(4408, 'Join timeout');
      cleanupConnection(client.connectionId);
    }
  }, 5000);
}

function handleMessage(client: ClientConnection, msg: { type: string; [key: string]: unknown }) {
  switch (msg.type) {
    case 'room.join':
      handleRoomJoin(client, msg as { roomId?: string; viaPortalId?: string });
      break;
    case 'cursor.update':
      handleCursorUpdate(client, msg as { x?: number; y?: number });
      break;
    default:
      sendMessage(client, { type: 'error', message: `Unknown message type: ${msg.type}` });
  }
}

function sendMessage(client: ClientConnection, msg: unknown) {
  if (client.ws.readyState !== WebSocket.OPEN) return;

  const data = JSON.stringify(msg);
  client.sendBuffer += data.length;

  // Backpressure: disconnect slow consumers
  if (client.sendBuffer > 1_048_576) { // 1MB buffer
    client.ws.close(4429, 'Slow consumer');
    cleanupConnection(client.connectionId);
    return;
  }

  client.ws.send(data, () => {
    client.sendBuffer -= data.length;
  });
}

function cleanupConnection(connectionId: string) {
  const client = connections.get(connectionId);
  if (!client) return;

  // Leave room (presence cleanup)
  if (client.currentRoomId) {
    leaveRoom(client).catch(() => {});
  }
  cleanupPresence(connectionId);

  redis.zrem(userConnectionsKey(client.userId), connectionId);
  connections.delete(connectionId);
}

function parseCookie(header: string, name: string): string | undefined {
  const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match?.[1];
}

// Export for Phase 9 to extend
export { connections, sendMessage, type ClientConnection };
