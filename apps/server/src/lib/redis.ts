import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

export const redis = new Redis(REDIS_URL, { maxRetriesPerRequest: 3 });
export const redisSub = new Redis(REDIS_URL, { maxRetriesPerRequest: 3 });

// ── Channel naming ──
export function roomChannel(roomId: string): string {
  return `room:${roomId}:events`;
}

// ── Presence keys ──
export function presenceKey(roomId: string): string {
  return `presence:${roomId}`;
}

export function userConnectionsKey(userId: string): string {
  return `ws:connections:${userId}`;
}

export const PRESENCE_TTL = 60; // seconds
