import type { FastifyInstance } from 'fastify';
import { eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { db, schema } from '../db/index.js';
import { requireAuth } from '../auth/middleware.js';
import { assetKey, createPresignedPut, createPresignedGet, publicUrl } from '../lib/s3.js';

const MIME_WHITELIST: Record<string, { maxBytes: number; category: 'image' | 'audio' }> = {
  'image/png': { maxBytes: 10_485_760, category: 'image' },
  'image/jpeg': { maxBytes: 10_485_760, category: 'image' },
  'image/webp': { maxBytes: 10_485_760, category: 'image' },
  'image/gif': { maxBytes: 10_485_760, category: 'image' },
  'audio/mpeg': { maxBytes: 8_388_608, category: 'audio' },
  'audio/ogg': { maxBytes: 8_388_608, category: 'audio' },
  'audio/wav': { maxBytes: 8_388_608, category: 'audio' },
};

export async function assetRoutes(app: FastifyInstance) {
  // ── POST /v1/assets/upload-requests ──
  app.post('/v1/assets/upload-requests', async (req, reply) => {
    if (!requireAuth(req, reply)) return;

    const { roomId, filename, mimeType } = req.body as {
      roomId: string;
      filename: string;
      mimeType: string;
    };

    // Validate mime
    const allowed = MIME_WHITELIST[mimeType];
    if (!allowed) {
      return reply.status(400).send({
        error: `Unsupported mime type: ${mimeType}`,
        allowed: Object.keys(MIME_WHITELIST),
      });
    }

    // Verify room ownership
    const [room] = await db.select({ ownerUserId: schema.rooms.ownerUserId })
      .from(schema.rooms)
      .where(eq(schema.rooms.id, roomId))
      .limit(1);

    if (!room || room.ownerUserId !== req.session!.userId) {
      return reply.status(404).send({ error: 'Room not found' });
    }

    const assetId = nanoid();
    const key = assetKey(roomId, assetId, filename);

    // Create presigned URL
    const uploadUrl = await createPresignedPut(key, mimeType, allowed.maxBytes);

    // Create asset record
    await db.insert(schema.assets).values({
      id: assetId,
      roomId,
      uploadedByUserId: req.session!.userId,
      filename,
      mimeType,
      status: 'pending',
      s3Key: key,
    });

    return reply.status(201).send({ assetId, uploadUrl, expiresIn: 900 });
  });

  // ── POST /v1/assets/:assetId/complete ──
  app.post('/v1/assets/:assetId/complete', async (req, reply) => {
    if (!requireAuth(req, reply)) return;

    const { assetId } = req.params as { assetId: string };
    const { sizeBytes, width, height, duration } = req.body as {
      sizeBytes?: number;
      width?: number;
      height?: number;
      duration?: number;
    };

    const [asset] = await db.select()
      .from(schema.assets)
      .where(eq(schema.assets.id, assetId))
      .limit(1);

    if (!asset || asset.uploadedByUserId !== req.session!.userId) {
      return reply.status(404).send({ error: 'Asset not found' });
    }

    if (asset.status === 'ready') {
      return reply.status(400).send({ error: 'Asset already marked ready' });
    }

    // Validate dimensions/duration
    const allowed = MIME_WHITELIST[asset.mimeType];
    if (allowed?.category === 'image') {
      if (width && height && (width > 4096 || height > 4096)) {
        return reply.status(400).send({ error: 'Image dimensions exceed 4096×4096' });
      }
    }
    if (allowed?.category === 'audio') {
      if (duration && duration > 30) {
        return reply.status(400).send({ error: 'Audio duration exceeds 30 seconds' });
      }
    }

    await db.update(schema.assets)
      .set({
        status: 'ready',
        sizeBytes: sizeBytes ?? null,
        readyAt: new Date(),
      })
      .where(eq(schema.assets.id, assetId));

    return reply.send({ ok: true, url: publicUrl(asset.s3Key) });
  });
}

// ── Resolve asset URLs for room GET responses ──
export async function resolveAssets(roomId: string, isPublic: boolean): Promise<Record<string, string>> {
  const assets = await db.select({
    id: schema.assets.id,
    s3Key: schema.assets.s3Key,
    status: schema.assets.status,
  })
    .from(schema.assets)
    .where(eq(schema.assets.roomId, roomId));

  const resolved: Record<string, string> = {};
  for (const asset of assets) {
    if (asset.status !== 'ready') continue;
    resolved[asset.id] = isPublic
      ? publicUrl(asset.s3Key)
      : await createPresignedGet(asset.s3Key, 3600);
  }
  return resolved;
}
