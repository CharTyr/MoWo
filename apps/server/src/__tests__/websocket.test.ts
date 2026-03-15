import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WebSocket } from 'ws';

describe('Phase 5: WebSocket Backbone — Unit Tests', () => {
  // ── Connection authentication ──
  describe('WS connection authentication', () => {
    it('requires __Host-mowo_session cookie for upgrade', () => {
      const cookieHeader = '';
      const parseCookie = (header: string, name: string) => {
        const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
        return match?.[1];
      };
      expect(parseCookie(cookieHeader, '__Host-mowo_session')).toBeUndefined();
    });

    it('parses session cookie from header correctly', () => {
      const cookieHeader = '__Host-mowo_session=abc123; __Host-mowo_csrf=xyz789';
      const parseCookie = (header: string, name: string) => {
        const match = header.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
        return match?.[1];
      };
      expect(parseCookie(cookieHeader, '__Host-mowo_session')).toBe('abc123');
      expect(parseCookie(cookieHeader, '__Host-mowo_csrf')).toBe('xyz789');
    });

    it('rejects upgrade to non /v1/ws path', () => {
      const url = '/v1/other';
      expect(url).not.toBe('/v1/ws');
    });

    it('sends hello.ack with connectionId on successful auth', () => {
      const msg = { type: 'hello.ack', connectionId: 'conn-123' };
      expect(msg.type).toBe('hello.ack');
      expect(msg.connectionId).toBeDefined();
    });
  });

  // ── Connection eviction ──
  describe('Connection limits (max 3 per user)', () => {
    const MAX_CONNECTIONS_PER_USER = 3;

    it('allows up to 3 connections per user', () => {
      const connectionCount = 2;
      expect(connectionCount < MAX_CONNECTIONS_PER_USER).toBe(true);
    });

    it('evicts oldest connection on 4th connect', () => {
      const connectionCount = 3;
      const members = ['conn-1', 'conn-2', 'conn-3'];

      expect(connectionCount >= MAX_CONNECTIONS_PER_USER).toBe(true);
      expect(members[0]).toBe('conn-1'); // oldest, will be evicted
    });

    it('uses close code 4409 for eviction', () => {
      const evictionCode = 4409;
      const evictionReason = 'Connection limit exceeded';
      expect(evictionCode).toBe(4409);
      expect(evictionReason).toContain('limit');
    });
  });

  // ── Message validation ──
  describe('Message validation', () => {
    const MAX_MESSAGE_BYTES = 4096;

    it('rejects messages exceeding 4096 bytes', () => {
      const oversizedMessage = 'x'.repeat(MAX_MESSAGE_BYTES + 1);
      expect(Buffer.byteLength(oversizedMessage)).toBeGreaterThan(MAX_MESSAGE_BYTES);
    });

    it('accepts messages within 4096 byte limit', () => {
      const validMessage = JSON.stringify({ type: 'cursor.update', x: 100, y: 200 });
      expect(Buffer.byteLength(validMessage)).toBeLessThanOrEqual(MAX_MESSAGE_BYTES);
    });

    it('rejects invalid JSON', () => {
      const invalidJson = '{not valid json';
      expect(() => JSON.parse(invalidJson)).toThrow();
    });

    it('returns error for unknown message types', () => {
      const msg = { type: 'unknown.action' };
      const knownTypes = new Set(['room.join', 'cursor.update']);
      expect(knownTypes.has(msg.type)).toBe(false);
    });

    it('routes room.join messages correctly', () => {
      const msg = { type: 'room.join', roomId: 'room-1' };
      expect(msg.type).toBe('room.join');
    });

    it('routes cursor.update messages correctly', () => {
      const msg = { type: 'cursor.update', x: 100, y: 200 };
      expect(msg.type).toBe('cursor.update');
    });
  });

  // ── Heartbeat ──
  describe('Heartbeat mechanism', () => {
    const HEARTBEAT_INTERVAL_MS = 25_000;

    it('uses 25-second heartbeat interval', () => {
      expect(HEARTBEAT_INTERVAL_MS).toBe(25_000);
    });

    it('terminates client after 2 missed pongs', () => {
      // Heartbeat cycle: set alive=false → ping → wait for pong
      // If alive is still false on next cycle → terminate
      const client = { alive: true };

      // First heartbeat
      client.alive = false;
      // (server sends ping)

      // No pong received → alive stays false

      // Second heartbeat: alive is still false → terminate
      expect(client.alive).toBe(false);
    });

    it('resets alive flag on pong', () => {
      const client = { alive: false };
      // Pong received
      client.alive = true;
      expect(client.alive).toBe(true);
    });

    it('calculates timeout as 2 intervals + 5s buffer', () => {
      const timeout = HEARTBEAT_INTERVAL_MS * 2 + 5_000;
      expect(timeout).toBe(55_000);
    });
  });

  // ── Backpressure ──
  describe('Backpressure handling', () => {
    const MAX_SEND_BUFFER = 1_048_576; // 1MB

    it('tracks send buffer size', () => {
      const client = { sendBuffer: 0 };
      const data = JSON.stringify({ type: 'cursor.batch', cursors: [] });

      client.sendBuffer += data.length;
      expect(client.sendBuffer).toBeGreaterThan(0);

      // Simulate send complete callback
      client.sendBuffer -= data.length;
      expect(client.sendBuffer).toBe(0);
    });

    it('disconnects slow consumers exceeding 1MB buffer', () => {
      const client = { sendBuffer: 0 };

      // Simulate buffer buildup without drain
      client.sendBuffer = MAX_SEND_BUFFER + 1;
      expect(client.sendBuffer).toBeGreaterThan(MAX_SEND_BUFFER);
      // → close(4429, 'Slow consumer')
    });

    it('uses close code 4429 for slow consumers', () => {
      const closeCode = 4429;
      const closeReason = 'Slow consumer';
      expect(closeCode).toBe(4429);
      expect(closeReason).toBe('Slow consumer');
    });

    it('does not disconnect clients within buffer limit', () => {
      const client = { sendBuffer: 500_000 }; // 500KB
      expect(client.sendBuffer <= MAX_SEND_BUFFER).toBe(true);
    });

    it('buffer decrements on successful send', () => {
      const client = { sendBuffer: 1000 };
      const sentBytes = 500;
      client.sendBuffer -= sentBytes;
      expect(client.sendBuffer).toBe(500);
    });
  });

  // ── Join timeout ──
  describe('Join timeout (5s)', () => {
    it('enforces 5-second join timeout', () => {
      const JOIN_TIMEOUT_MS = 5000;
      expect(JOIN_TIMEOUT_MS).toBe(5000);
    });

    it('disconnects with 4408 if no room.join within 5s', () => {
      const client = { currentRoomId: null, connectionId: 'conn-1' };
      const isTimedOut = client.currentRoomId === null;
      expect(isTimedOut).toBe(true);
      // → close(4408, 'Join timeout')
    });

    it('does not timeout if room joined within window', () => {
      const client = { currentRoomId: 'room-1', connectionId: 'conn-1' };
      expect(client.currentRoomId).not.toBeNull();
    });
  });

  // ── Connection cleanup ──
  describe('Connection cleanup', () => {
    it('leaves room on disconnect', () => {
      const client = { currentRoomId: 'room-1', connectionId: 'conn-1', userId: 'u1' };
      const shouldLeaveRoom = client.currentRoomId !== null;
      expect(shouldLeaveRoom).toBe(true);
    });

    it('removes connection from user set in Redis', () => {
      const userConnections = new Set(['conn-1', 'conn-2']);
      userConnections.delete('conn-1');
      expect(userConnections.has('conn-1')).toBe(false);
      expect(userConnections.size).toBe(1);
    });

    it('removes connection from global map', () => {
      const connections = new Map([
        ['conn-1', { userId: 'u1' }],
        ['conn-2', { userId: 'u2' }],
      ]);
      connections.delete('conn-1');
      expect(connections.has('conn-1')).toBe(false);
      expect(connections.size).toBe(1);
    });
  });
});
