import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, desc } from 'drizzle-orm';
import { db, schema } from '../db/index.js';
import { requireAuth } from '../auth/middleware.js';
import { validateSnapshot, checkSnapshotSize } from './validation.js';
import { simplifyPoints } from '../lib/simplify.js';
import { QUOTAS } from '@mowo/common';

export async function roomRoutes(app: FastifyInstance) {
  // ── GET /v1/rooms/by-handle/:handle ──
  app.get('/v1/rooms/by-handle/:handle', async (req, reply) => {
    const { handle } = req.params as { handle: string };

    const [user] = await db.select({
      id: schema.users.id,
      handle: schema.users.handle,
      displayName: schema.users.displayName,
      avatarPngUrl: schema.users.avatarPngUrl,
    })
      .from(schema.users)
      .where(eq(schema.users.handle, handle.toLowerCase()))
      .limit(1);

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    const [room] = await db.select()
      .from(schema.rooms)
      .where(eq(schema.rooms.ownerUserId, user.id))
      .limit(1);

    if (!room || !room.isPublic) {
      return reply.status(404).send({ error: 'Room not found' });
    }

    // Get latest published version
    const [version] = await db.select()
      .from(schema.roomVersions)
      .where(eq(schema.roomVersions.roomId, room.id))
      .orderBy(desc(schema.roomVersions.versionNo))
      .limit(1);

    return reply.send({
      room: {
        id: room.id,
        title: room.title,
        description: room.description,
        backgroundColor: room.backgroundColor,
        isPublic: room.isPublic,
        guestInteractionsEnabled: room.guestInteractionsEnabled,
        publishedVersionNo: room.publishedVersionNo,
        snapshot: version?.snapshotJson ?? null,
        thumbnailUrl: version?.thumbnailUrl ?? null,
      },
      owner: user,
      presenceSummary: { visitorCount: 0, isOwnerOnline: false }, // placeholder until Phase 9
    });
  });

  // ── GET /v1/rooms/:roomId ──
  app.get('/v1/rooms/:roomId', async (req, reply) => {
    const { roomId } = req.params as { roomId: string };
    const view = (req.query as { view?: string }).view ?? 'published';

    const [room] = await db.select()
      .from(schema.rooms)
      .where(eq(schema.rooms.id, roomId))
      .limit(1);

    if (!room) {
      return reply.status(404).send({ error: 'Room not found' });
    }

    // Draft access: owner only
    if (view === 'draft') {
      if (!req.session || req.session.userId !== room.ownerUserId) {
        return reply.status(403).send({ error: 'Draft access denied' });
      }
      const json = JSON.stringify(room.draftSnapshotJson);
      const etag = `"draft-${room.draftRevision}"`;
      reply.header('etag', etag);
      if (json.length > 100_000) reply.header('content-encoding', 'identity'); // let fastify handle gzip
      return reply.send({
        room: {
          id: room.id,
          title: room.title,
          description: room.description,
          backgroundColor: room.backgroundColor,
          draftRevision: room.draftRevision,
          snapshot: room.draftSnapshotJson,
        },
      });
    }

    // Published access: public check
    if (!room.isPublic && (!req.session || req.session.userId !== room.ownerUserId)) {
      return reply.status(404).send({ error: 'Room not found' });
    }

    const [version] = await db.select()
      .from(schema.roomVersions)
      .where(eq(schema.roomVersions.roomId, room.id))
      .orderBy(desc(schema.roomVersions.versionNo))
      .limit(1);

    if (!version) {
      return reply.send({ room: { id: room.id, title: room.title, snapshot: null } });
    }

    const etag = `"v${version.versionNo}"`;
    reply.header('etag', etag);

    return reply.send({
      room: {
        id: room.id,
        title: room.title,
        description: room.description,
        backgroundColor: room.backgroundColor,
        guestInteractionsEnabled: room.guestInteractionsEnabled,
        publishedVersionNo: version.versionNo,
        snapshot: version.snapshotJson,
        thumbnailUrl: version.thumbnailUrl,
      },
    });
  });

  // ── PATCH /v1/rooms/:roomId/metadata ──
  app.patch('/v1/rooms/:roomId/metadata', async (req, reply) => {
    if (!requireAuth(req, reply)) return;

    const { roomId } = req.params as { roomId: string };
    const body = req.body as Record<string, unknown>;

    const [room] = await db.select({ ownerUserId: schema.rooms.ownerUserId })
      .from(schema.rooms)
      .where(eq(schema.rooms.id, roomId))
      .limit(1);

    if (!room || room.ownerUserId !== req.session!.userId) {
      return reply.status(404).send({ error: 'Room not found' });
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };

    if (typeof body.title === 'string') {
      if (body.title.length < 1 || body.title.length > 80) {
        return reply.status(400).send({ error: 'Title must be 1-80 characters' });
      }
      updates.title = body.title;
    }
    if (typeof body.description === 'string') {
      if (body.description.length > 500) {
        return reply.status(400).send({ error: 'Description max 500 characters' });
      }
      updates.description = body.description;
    }
    if (typeof body.backgroundColor === 'string') {
      updates.backgroundColor = body.backgroundColor;
    }
    if (typeof body.isPublic === 'boolean') {
      updates.isPublic = body.isPublic;
    }
    if (typeof body.guestInteractionsEnabled === 'boolean') {
      updates.guestInteractionsEnabled = body.guestInteractionsEnabled;
    }

    await db.update(schema.rooms).set(updates).where(eq(schema.rooms.id, roomId));
    return reply.send({ ok: true });
  });

  // ── PUT /v1/rooms/:roomId/draft ──
  app.put('/v1/rooms/:roomId/draft', async (req, reply) => {
    if (!requireAuth(req, reply)) return;

    const { roomId } = req.params as { roomId: string };
    const { baseRevision, snapshot: rawSnapshot } = req.body as {
      baseRevision: number;
      snapshot: unknown;
    };

    // Owner check
    const [room] = await db.select({
      ownerUserId: schema.rooms.ownerUserId,
      draftRevision: schema.rooms.draftRevision,
      draftSnapshotJson: schema.rooms.draftSnapshotJson,
    })
      .from(schema.rooms)
      .where(eq(schema.rooms.id, roomId))
      .limit(1);

    if (!room || room.ownerUserId !== req.session!.userId) {
      return reply.status(404).send({ error: 'Room not found' });
    }

    // Validate snapshot
    const result = validateSnapshot(rawSnapshot);
    if (!result.ok) {
      return reply.status(400).send({ error: result.error });
    }

    // Douglas-Peucker simplification for freehand shapes (room limit: 2000 pts, NOT avatar's 500)
    const snapshot = result.snapshot;
    for (const shape of snapshot.shapes) {
      if (shape.type === 'freehand' && shape.points && shape.points.length > QUOTAS.MAX_POINTS_PER_FREEHAND_SHAPE) {
        shape.points = simplifyPoints(shape.points, 1.5);
        if (shape.points.length > QUOTAS.MAX_POINTS_PER_FREEHAND_SHAPE) {
          shape.points = shape.points.slice(0, QUOTAS.MAX_POINTS_PER_FREEHAND_SHAPE);
        }
      }
    }

    // Size check
    const json = JSON.stringify(snapshot);
    if (!checkSnapshotSize(json)) {
      return reply.status(413).send({ error: 'Snapshot exceeds 2MB limit' });
    }

    // CAS update: WHERE room_id=? AND draft_revision=baseRevision
    const updated = await db.update(schema.rooms)
      .set({
        draftSnapshotJson: snapshot as unknown as Record<string, unknown>,
        draftRevision: room.draftRevision + 1,
        updatedAt: new Date(),
      })
      .where(and(
        eq(schema.rooms.id, roomId),
        eq(schema.rooms.draftRevision, baseRevision),
      ))
      .returning({ draftRevision: schema.rooms.draftRevision });

    if (updated.length === 0) {
      // Conflict: return current server state
      const [current] = await db.select({
        draftRevision: schema.rooms.draftRevision,
        draftSnapshotJson: schema.rooms.draftSnapshotJson,
      })
        .from(schema.rooms)
        .where(eq(schema.rooms.id, roomId))
        .limit(1);

      return reply.status(409).send({
        error: 'Draft revision conflict',
        currentRevision: current?.draftRevision,
        serverSnapshot: current?.draftSnapshotJson,
      });
    }

    // Return canonical snapshot + new revision
    return reply.send({
      revision: updated[0].draftRevision,
      snapshot, // canonical (post-simplification)
    });
  });
}
