import { redis, redisSub, roomChannel, presenceKey, PRESENCE_TTL } from '../lib/redis.js';
import { db, schema } from '../db/index.js';
import { eq } from 'drizzle-orm';
import type { ClientConnection } from './handler.js';
import { connections, sendMessage } from './handler.js';

// ── Room membership tracking (per-process) ──
const roomMembers = new Map<string, Set<string>>(); // roomId → connectionIds
const subscribedChannels = new Set<string>();

// ── Rate limiting (per-connection) ──
interface RateLimitState {
  joinCount: number;
  joinWindowStart: number;
  cursorCount: number;
  cursorWindowStart: number;
}
const rateLimits = new Map<string, RateLimitState>();

const MAX_JOINS_PER_MIN = 20;
const MAX_CURSORS_PER_SEC = 10;

// ── Cursor batch buffer ──
interface CursorEntry { x: number; y: number; userId: string; handle: string }
const cursorBatches = new Map<string, Map<string, CursorEntry>>(); // roomId → userId → cursor
let cursorFlushTimer: ReturnType<typeof setInterval> | null = null;

// ── Initialize Redis pub/sub listener (idempotent) ──
let presenceInitialized = false;

export function initPresenceSubscriber() {
  if (presenceInitialized) return;
  presenceInitialized = true;

  redisSub.on('message', (channel, message) => {
    // Find which room this channel belongs to
    const match = channel.match(/^room:(.+):events$/);
    if (!match) return;
    const roomId = match[1];

    const members = roomMembers.get(roomId);
    if (!members) return;

    // Broadcast to all local connections in this room
    for (const connId of members) {
      const client = connections.get(connId);
      if (client) {
        sendMessage(client, JSON.parse(message));
      }
    }
  });

  // Start cursor batch flush (100ms interval)
  cursorFlushTimer = setInterval(flushCursorBatches, 100);
}

// ── Rate limit helpers ──
function getRateLimit(connectionId: string): RateLimitState {
  let state = rateLimits.get(connectionId);
  if (!state) {
    state = { joinCount: 0, joinWindowStart: Date.now(), cursorCount: 0, cursorWindowStart: Date.now() };
    rateLimits.set(connectionId, state);
  }
  return state;
}

function checkJoinRate(connectionId: string): boolean {
  const state = getRateLimit(connectionId);
  const now = Date.now();
  if (now - state.joinWindowStart > 60_000) {
    state.joinCount = 0;
    state.joinWindowStart = now;
  }
  if (state.joinCount >= MAX_JOINS_PER_MIN) return false;
  state.joinCount++;
  return true;
}

function checkCursorRate(connectionId: string): boolean {
  const state = getRateLimit(connectionId);
  const now = Date.now();
  if (now - state.cursorWindowStart > 1_000) {
    state.cursorCount = 0;
    state.cursorWindowStart = now;
  }
  if (state.cursorCount >= MAX_CURSORS_PER_SEC) return false;
  state.cursorCount++;
  return true;
}

// ── room.join ──
export async function handleRoomJoin(
  client: ClientConnection,
  msg: { roomId?: string; viaPortalId?: string },
) {
  const { roomId, viaPortalId } = msg;
  if (!roomId || typeof roomId !== 'string') {
    sendMessage(client, { type: 'error', message: 'roomId required' });
    return;
  }

  // Rate limit
  if (!checkJoinRate(client.connectionId)) {
    sendMessage(client, { type: 'error', message: 'Too many room joins, try again later' });
    return;
  }

  // Verify room exists
  const [room] = await db.select({ id: schema.rooms.id, isPublic: schema.rooms.isPublic, ownerUserId: schema.rooms.ownerUserId })
    .from(schema.rooms)
    .where(eq(schema.rooms.id, roomId))
    .limit(1);

  // Guard: connection may have closed during DB query
  if (!connections.has(client.connectionId)) return;

  if (!room) {
    sendMessage(client, { type: 'error', message: 'Room not found' });
    return;
  }

  // Access check: private rooms require owner
  if (!room.isPublic && room.ownerUserId !== client.userId) {
    sendMessage(client, { type: 'error', message: 'Room access denied' });
    return;
  }

  // Atomic room switch: leave old room first
  if (client.currentRoomId && client.currentRoomId !== roomId) {
    await leaveRoom(client);
    if (!connections.has(client.connectionId)) return;
  }

  // Skip if already in this room
  if (client.currentRoomId === roomId) {
    sendMessage(client, { type: 'error', message: 'Already in this room' });
    return;
  }

  // Join new room — wrap Redis operations in try/catch to avoid partial join state
  try {
    client.currentRoomId = roomId;

    // Add to local room membership
    let members = roomMembers.get(roomId);
    if (!members) {
      members = new Set();
      roomMembers.set(roomId, members);
    }
    members.add(client.connectionId);

    // Subscribe to Redis channel (if first local member)
    const channel = roomChannel(roomId);
    if (!subscribedChannels.has(channel)) {
      await redisSub.subscribe(channel);
      subscribedChannels.add(channel);
    }

    if (!connections.has(client.connectionId)) {
      // Connection died during subscribe — roll back
      await leaveRoom(client);
      return;
    }

    // Add to Redis presence HASH with TTL
    // NOTE: Uses userId as key — known MVP limitation: multi-tab same-room
    // will cause last-writer-wins for presence. Acceptable for single-author model.
    const presenceData = JSON.stringify({
      userId: client.userId,
      handle: client.handle,
      displayName: client.displayName,
      avatarPngUrl: client.avatarPngUrl,
      connectionId: client.connectionId,
    });
    const pKey = presenceKey(roomId);
    await redis.hset(pKey, client.userId, presenceData);
    await redis.expire(pKey, PRESENCE_TTL);

    // Get presence snapshot (all users in this room)
    const allPresence = await redis.hgetall(pKey);
    const presenceSnapshot = Object.values(allPresence).map(v => {
      const p = JSON.parse(v);
      return { userId: p.userId, handle: p.handle, displayName: p.displayName, avatarPngUrl: p.avatarPngUrl };
    });

    // Send room.joined ack to the joining client
    sendMessage(client, {
      type: 'room.joined',
      roomId,
      viaPortalId: viaPortalId ?? null,
      presenceSnapshot,
    });

    // Broadcast presence.joined to other room members via Redis
    await redis.publish(channel, JSON.stringify({
      type: 'presence.joined',
      userId: client.userId,
      handle: client.handle,
      displayName: client.displayName,
      avatarPngUrl: client.avatarPngUrl,
    }));
  } catch {
    // Redis failure — roll back to avoid partial join state
    await leaveRoom(client).catch(() => {});
    sendMessage(client, { type: 'error', message: 'Failed to join room, try again' });
  }
}

// ── cursor.update ──
export function handleCursorUpdate(
  client: ClientConnection,
  msg: { x?: number; y?: number },
) {
  if (!client.currentRoomId) {
    sendMessage(client, { type: 'error', message: 'Not in a room' });
    return;
  }
  if (typeof msg.x !== 'number' || typeof msg.y !== 'number') {
    sendMessage(client, { type: 'error', message: 'x and y required' });
    return;
  }

  // Rate limit (10Hz)
  if (!checkCursorRate(client.connectionId)) return; // silently drop

  // Buffer for batch broadcast
  const roomId = client.currentRoomId;
  let batch = cursorBatches.get(roomId);
  if (!batch) {
    batch = new Map();
    cursorBatches.set(roomId, batch);
  }
  batch.set(client.userId, { x: msg.x, y: msg.y, userId: client.userId, handle: client.handle });
}

// ── Flush cursor batches (called every 100ms) ──
function flushCursorBatches() {
  for (const [roomId, batch] of cursorBatches) {
    if (batch.size === 0) continue;

    const cursors = Array.from(batch.values());
    batch.clear();

    // Broadcast via Redis pub/sub
    redis.publish(roomChannel(roomId), JSON.stringify({
      type: 'cursor.batch',
      cursors,
    })).catch(() => {});
  }
}

// ── Leave room ──
export async function leaveRoom(client: ClientConnection) {
  const roomId = client.currentRoomId;
  if (!roomId) return;

  client.currentRoomId = null;

  // Remove from Redis presence
  await redis.hdel(presenceKey(roomId), client.userId).catch(() => {});

  // Broadcast presence.left
  await redis.publish(roomChannel(roomId), JSON.stringify({
    type: 'presence.left',
    userId: client.userId,
  })).catch(() => {});

  // Remove from local room membership
  const members = roomMembers.get(roomId);
  if (members) {
    members.delete(client.connectionId);

    // Unsubscribe from Redis channel if no more local members
    if (members.size === 0) {
      roomMembers.delete(roomId);
      const channel = roomChannel(roomId);
      redisSub.unsubscribe(channel).catch(() => {});
      subscribedChannels.delete(channel);
    }
  }

  // Clean up cursor batch entry
  const batch = cursorBatches.get(roomId);
  if (batch) {
    batch.delete(client.userId);
    if (batch.size === 0) cursorBatches.delete(roomId);
  }
}

// ── Cleanup on disconnect ──
export function cleanupPresence(connectionId: string) {
  rateLimits.delete(connectionId);
}

// ── Ghost presence cleanup (periodic, 60s) ──
let ghostCleanupStarted = false;

export function startGhostCleanup() {
  if (ghostCleanupStarted) return;
  ghostCleanupStarted = true;

  setInterval(async () => {
    // Refresh TTL for rooms that have active local members
    for (const [roomId, members] of roomMembers) {
      if (members.size > 0) {
        await redis.expire(presenceKey(roomId), PRESENCE_TTL).catch(() => {});
      }
    }
  }, 30_000); // every 30s, refresh TTL
}
