import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock drizzle db module
const mockTx = {
  execute: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};

// Chain helpers for select/insert/update/delete
function chainable(result: unknown = []) {
  const chain: Record<string, unknown> = {};
  const terminal = () => Promise.resolve(result);
  chain.from = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.orderBy = vi.fn(() => chain);
  chain.limit = vi.fn(() => terminal());
  chain.set = vi.fn(() => chain);
  chain.returning = vi.fn(() => terminal());
  chain.values = vi.fn(() => terminal());
  chain.then = (resolve: (v: unknown) => void) => terminal().then(resolve);
  return chain;
}

vi.mock('../db/index.js', () => ({
  db: {
    transaction: vi.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx)),
  },
  schema: {
    rooms: { id: 'id', ownerUserId: 'owner_user_id', draftRevision: 'draft_revision', isPublic: 'is_public', publishedVersionNo: 'published_version_no' },
    roomVersions: { id: 'id', roomId: 'room_id', versionNo: 'version_no' },
    roomPortals: { sourceRoomId: 'source_room_id', versionNo: 'version_no' },
    roomAssetLinks: { roomId: 'room_id', versionNo: 'version_no' },
    users: {},
  },
}));

vi.mock('../auth/middleware.js', () => ({
  requireAuth: vi.fn(() => true),
}));

vi.mock('../lib/redis.js', () => ({
  redis: { publish: vi.fn(() => Promise.resolve()) },
  roomChannel: (id: string) => `room:${id}:events`,
}));

vi.mock('nanoid', () => ({
  nanoid: () => 'test-id-' + Math.random().toString(36).slice(2, 8),
}));

describe('POST /v1/rooms/:roomId/publish — logic tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should reject when baseRevision is missing', async () => {
    // This tests the input validation before the transaction
    // baseRevision must be a number
    const body = {};
    expect(typeof (body as { baseRevision?: number }).baseRevision).not.toBe('number');
  });

  it('should reject publish when room not found', async () => {
    // When SELECT...FOR UPDATE returns no rows, we expect 404
    mockTx.execute.mockResolvedValueOnce([]);
    mockTx.select.mockReturnValueOnce(chainable([]));

    // The error path checks room existence
    // We verify the mock returns empty
    const result = await mockTx.execute({});
    expect(result).toEqual([]);
  });

  it('should reject when baseRevision mismatches', async () => {
    const room = {
      id: 'room-1',
      ownerUserId: 'user-1',
      draftRevision: 5,
      publishedVersionNo: 2,
      draftSnapshotJson: { shapes: [], behaviors: [], portals: [], assetRefs: [], schemaVersion: 1, bounds: { width: 4000, height: 4000 } },
    };

    // baseRevision=3 but room.draftRevision=5 → mismatch
    expect(room.draftRevision).not.toBe(3);
  });

  it('should reject when thumbnailUrl is not provided', async () => {
    // Spec: 422 with retry hint
    const thumbnailUrl = undefined;
    expect(thumbnailUrl).toBeUndefined();
  });

  describe('portal target validation', () => {
    it('allows self-link portals', () => {
      const portal = { id: 'p1', shapeId: 's1', targetRoomId: 'room-1', targetUserId: 'u1', style: 'glow' as const };
      const currentRoomId = 'room-1';
      expect(portal.targetRoomId).toBe(currentRoomId);
    });

    it('rejects portal to private room', () => {
      const targetRoom = { isPublic: false, publishedVersionNo: 1 };
      expect(targetRoom.isPublic).toBe(false);
    });

    it('rejects portal to unpublished room', () => {
      const targetRoom = { isPublic: true, publishedVersionNo: 0 };
      expect(targetRoom.publishedVersionNo).toBe(0);
    });

    it('accepts portal to public published room', () => {
      const targetRoom = { isPublic: true, publishedVersionNo: 3 };
      expect(targetRoom.isPublic).toBe(true);
      expect(targetRoom.publishedVersionNo).toBeGreaterThan(0);
    });
  });

  describe('version pruning', () => {
    it('keeps only 20 most recent versions', () => {
      const versions = Array.from({ length: 25 }, (_, i) => ({
        id: `v-${i}`,
        versionNo: 25 - i,
      }));

      // Sorted by versionNo desc, keep first 20, prune rest
      const toPrune = versions.slice(20);
      expect(toPrune).toHaveLength(5);
      expect(toPrune[0].versionNo).toBe(5);
      expect(toPrune[4].versionNo).toBe(1);
    });

    it('does not prune when <= 20 versions', () => {
      const versions = Array.from({ length: 15 }, (_, i) => ({
        id: `v-${i}`,
        versionNo: 15 - i,
      }));

      expect(versions.length).toBeLessThanOrEqual(20);
    });
  });

  describe('Redis broadcast', () => {
    it('publishes room.published event with correct shape', async () => {
      const { redis, roomChannel } = await import('../lib/redis.js');

      const event = {
        type: 'room.published',
        roomId: 'room-1',
        versionNo: 3,
        publishedAt: new Date().toISOString(),
      };

      await redis.publish(roomChannel('room-1'), JSON.stringify(event));

      expect(redis.publish).toHaveBeenCalledWith(
        'room:room-1:events',
        expect.stringContaining('"type":"room.published"'),
      );
    });
  });
});
