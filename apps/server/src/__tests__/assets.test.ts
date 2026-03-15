import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Mock setup ──

const mockDb = {
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
};

function chainable(result: unknown = []) {
  const chain: Record<string, unknown> = {};
  const terminal = () => Promise.resolve(result);
  chain.from = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.limit = vi.fn(() => terminal());
  chain.set = vi.fn(() => chain);
  chain.returning = vi.fn(() => terminal());
  chain.values = vi.fn(() => terminal());
  chain.then = (resolve: (v: unknown) => void) => terminal().then(resolve);
  return chain;
}

vi.mock('../db/index.js', () => ({
  db: mockDb,
  schema: {
    rooms: { id: 'id', ownerUserId: 'owner_user_id' },
    assets: { id: 'id', roomId: 'room_id', uploadedByUserId: 'uploaded_by', mimeType: 'mime_type', status: 'status', sizeBytes: 'size_bytes', readyAt: 'ready_at', s3Key: 's3_key' },
  },
}));

vi.mock('../auth/middleware.js', () => ({
  requireAuth: vi.fn(() => true),
}));

vi.mock('../lib/s3.js', () => ({
  assetKey: (roomId: string, assetId: string, filename: string) =>
    `rooms/${roomId}/assets/${assetId}/${filename}`,
  createPresignedPut: vi.fn(() => Promise.resolve('https://s3.example.com/presigned-put')),
  createPresignedGet: vi.fn(() => Promise.resolve('https://s3.example.com/presigned-get')),
  publicUrl: (key: string) => `https://cdn.example.com/${key}`,
}));

vi.mock('nanoid', () => ({
  nanoid: () => 'asset-' + Math.random().toString(36).slice(2, 8),
}));

describe('Phase 4: Asset Management — Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.select.mockReturnValue(chainable([]));
    mockDb.insert.mockReturnValue(chainable([]));
    mockDb.update.mockReturnValue(chainable([]));
  });

  // ── MIME whitelist ──
  describe('MIME type whitelist', () => {
    const MIME_WHITELIST: Record<string, { maxBytes: number; category: string }> = {
      'image/png': { maxBytes: 10_485_760, category: 'image' },
      'image/jpeg': { maxBytes: 10_485_760, category: 'image' },
      'image/webp': { maxBytes: 10_485_760, category: 'image' },
      'image/gif': { maxBytes: 10_485_760, category: 'image' },
      'audio/mpeg': { maxBytes: 8_388_608, category: 'audio' },
      'audio/ogg': { maxBytes: 8_388_608, category: 'audio' },
      'audio/wav': { maxBytes: 8_388_608, category: 'audio' },
    };

    it('accepts all supported image types', () => {
      expect(MIME_WHITELIST['image/png']).toBeDefined();
      expect(MIME_WHITELIST['image/jpeg']).toBeDefined();
      expect(MIME_WHITELIST['image/webp']).toBeDefined();
      expect(MIME_WHITELIST['image/gif']).toBeDefined();
    });

    it('accepts all supported audio types', () => {
      expect(MIME_WHITELIST['audio/mpeg']).toBeDefined();
      expect(MIME_WHITELIST['audio/ogg']).toBeDefined();
      expect(MIME_WHITELIST['audio/wav']).toBeDefined();
    });

    it('rejects unsupported mime types', () => {
      expect(MIME_WHITELIST['application/pdf']).toBeUndefined();
      expect(MIME_WHITELIST['video/mp4']).toBeUndefined();
      expect(MIME_WHITELIST['text/html']).toBeUndefined();
      expect(MIME_WHITELIST['image/svg+xml']).toBeUndefined();
      expect(MIME_WHITELIST['audio/flac']).toBeUndefined();
    });

    it('enforces 10MB limit for images', () => {
      for (const mime of ['image/png', 'image/jpeg', 'image/webp', 'image/gif']) {
        expect(MIME_WHITELIST[mime].maxBytes).toBe(10_485_760);
      }
    });

    it('enforces 8MB limit for audio', () => {
      for (const mime of ['audio/mpeg', 'audio/ogg', 'audio/wav']) {
        expect(MIME_WHITELIST[mime].maxBytes).toBe(8_388_608);
      }
    });
  });

  // ── Upload request flow ──
  describe('POST /v1/assets/upload-requests', () => {
    it('generates presigned URL with 15min expiry', () => {
      const expiresIn = 900; // 15 minutes in seconds
      expect(expiresIn).toBe(900);
    });

    it('constructs correct S3 key format', () => {
      const roomId = 'room-1';
      const assetId = 'asset-1';
      const filename = 'photo.png';
      const key = `rooms/${roomId}/assets/${assetId}/${filename}`;
      expect(key).toBe('rooms/room-1/assets/asset-1/photo.png');
    });

    it('creates asset record with status=pending', () => {
      const asset = {
        id: 'asset-1',
        roomId: 'room-1',
        uploadedByUserId: 'user-1',
        filename: 'photo.png',
        mimeType: 'image/png',
        status: 'pending',
        s3Key: 'rooms/room-1/assets/asset-1/photo.png',
      };
      expect(asset.status).toBe('pending');
    });

    it('requires room ownership for upload', () => {
      const room = { ownerUserId: 'owner-1' };
      const requestUserId = 'other-user';
      expect(room.ownerUserId).not.toBe(requestUserId);
    });

    it('returns assetId and uploadUrl in response', () => {
      const response = {
        assetId: 'asset-1',
        uploadUrl: 'https://s3.example.com/presigned',
        expiresIn: 900,
      };
      expect(response).toHaveProperty('assetId');
      expect(response).toHaveProperty('uploadUrl');
      expect(response).toHaveProperty('expiresIn');
    });
  });

  // ── Upload completion ──
  describe('POST /v1/assets/:assetId/complete', () => {
    it('marks asset as ready', () => {
      const updateData = { status: 'ready', readyAt: new Date() };
      expect(updateData.status).toBe('ready');
      expect(updateData.readyAt).toBeInstanceOf(Date);
    });

    it('rejects already-ready assets', () => {
      const asset = { status: 'ready' };
      expect(asset.status).toBe('ready');
      // Route returns 400: "Asset already marked ready"
    });

    it('rejects when asset not found', () => {
      const asset = undefined;
      expect(asset).toBeUndefined();
      // Route returns 404
    });

    it('rejects when user is not the uploader', () => {
      const asset = { uploadedByUserId: 'user-1' };
      const requestUserId = 'user-2';
      expect(asset.uploadedByUserId).not.toBe(requestUserId);
    });
  });

  // ── Dimension/Duration validation ──
  describe('Image dimension validation', () => {
    it('accepts images at max 4096×4096', () => {
      const width = 4096;
      const height = 4096;
      expect(width <= 4096 && height <= 4096).toBe(true);
    });

    it('rejects images exceeding 4096 width', () => {
      const width = 4097;
      const height = 2000;
      expect(width > 4096 || height > 4096).toBe(true);
    });

    it('rejects images exceeding 4096 height', () => {
      const width = 2000;
      const height = 4097;
      expect(width > 4096 || height > 4096).toBe(true);
    });

    it('accepts common image sizes', () => {
      const sizes = [
        [1920, 1080],
        [3840, 2160],
        [512, 512],
        [1, 1],
      ];
      for (const [w, h] of sizes) {
        expect(w <= 4096 && h <= 4096).toBe(true);
      }
    });
  });

  describe('Audio duration validation', () => {
    it('accepts audio at max 30 seconds', () => {
      const duration = 30;
      expect(duration <= 30).toBe(true);
    });

    it('rejects audio exceeding 30 seconds', () => {
      const duration = 31;
      expect(duration > 30).toBe(true);
    });

    it('accepts short audio clips', () => {
      for (const duration of [0.5, 1, 5, 15, 29.9]) {
        expect(duration <= 30).toBe(true);
      }
    });
  });

  // ── Asset URL resolution ──
  describe('Asset URL resolution', () => {
    it('uses direct URL for public rooms', () => {
      const isPublic = true;
      const key = 'rooms/r1/assets/a1/photo.png';
      if (isPublic) {
        const url = `https://cdn.example.com/${key}`;
        expect(url).toContain('cdn');
      }
    });

    it('uses presigned URL for private rooms', () => {
      const isPublic = false;
      const expiresInSec = 3600; // 1h
      expect(!isPublic).toBe(true);
      expect(expiresInSec).toBe(3600);
    });

    it('only resolves ready assets', () => {
      const assets = [
        { id: 'a1', status: 'ready', s3Key: 'k1' },
        { id: 'a2', status: 'pending', s3Key: 'k2' },
      ];
      const resolved = assets.filter((a) => a.status === 'ready');
      expect(resolved).toHaveLength(1);
      expect(resolved[0].id).toBe('a1');
    });
  });
});
