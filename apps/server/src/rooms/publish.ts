import type { FastifyInstance } from 'fastify';
import { eq, and, desc, inArray } from 'drizzle-orm';
import { sql as rawSql } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { db, schema } from '../db/index.js';
import { requireAuth } from '../auth/middleware.js';
import { validateSnapshot } from './validation.js';
import { redis, roomChannel } from '../lib/redis.js';
import type { RoomSnapshotV1 } from '@mowo/common';

export async function publishRoutes(app: FastifyInstance) {
  // ── POST /v1/rooms/:roomId/publish ──
  app.post('/v1/rooms/:roomId/publish', async (req, reply) => {
    if (!requireAuth(req, reply)) return;

    const { roomId } = req.params as { roomId: string };
    const { baseRevision, thumbnailUrl } = req.body as {
      baseRevision: number;
      thumbnailUrl?: string;
    };

    if (typeof baseRevision !== 'number') {
      return reply.status(400).send({ error: 'baseRevision is required' });
    }

    try {
      const result = await db.transaction(async (tx) => {
        // 1. Acquire row lock
        await tx.execute(rawSql`SELECT id FROM rooms WHERE id = ${roomId} FOR UPDATE`);

        // 2. Read room data (within same transaction, lock held)
        const [room] = await tx.select()
          .from(schema.rooms)
          .where(eq(schema.rooms.id, roomId))
          .limit(1);

        if (!room) {
          throw { status: 404, error: 'Room not found' };
        }
        if (room.ownerUserId !== req.session!.userId) {
          throw { status: 403, error: 'Not room owner' };
        }

        // 3. Verify baseRevision matches current draft
        if (room.draftRevision !== baseRevision) {
          throw {
            status: 409,
            error: 'Draft revision mismatch',
            currentRevision: room.draftRevision,
          };
        }

        // 4. Validate draft exists and passes schema/referential integrity checks
        const rawSnapshot = room.draftSnapshotJson;
        if (!rawSnapshot) {
          throw { status: 400, error: 'No draft snapshot to publish' };
        }
        const validation = validateSnapshot(rawSnapshot);
        if (!validation.ok) {
          throw { status: 400, error: validation.error };
        }
        const snapshot: RoomSnapshotV1 = validation.snapshot;

        // 5. Verify thumbnail ready
        if (!thumbnailUrl) {
          throw {
            status: 422,
            error: 'Thumbnail required for publishing',
            hint: 'Upload a thumbnail via /v1/assets/upload-requests first, then retry',
          };
        }

        // 6. Validate portal targets against DB (batch query, not N+1)
        const externalTargetIds = (snapshot.portals ?? [])
          .map(p => p.targetRoomId)
          .filter(id => id !== roomId); // self-links are always OK

        if (externalTargetIds.length > 0) {
          const uniqueTargetIds = [...new Set(externalTargetIds)];
          const targets = await tx.select({
            id: schema.rooms.id,
            isPublic: schema.rooms.isPublic,
            publishedVersionNo: schema.rooms.publishedVersionNo,
          })
            .from(schema.rooms)
            .where(inArray(schema.rooms.id, uniqueTargetIds));

          const targetMap = new Map(targets.map(t => [t.id, t]));

          for (const targetId of uniqueTargetIds) {
            const target = targetMap.get(targetId);
            if (!target) {
              throw { status: 422, error: `Portal target room ${targetId} not found` };
            }
            if (!target.isPublic) {
              throw { status: 422, error: `Portal target room ${targetId} is private` };
            }
            if (target.publishedVersionNo === 0) {
              throw { status: 422, error: `Portal target room ${targetId} has not been published` };
            }
          }
        }

        // 7. Create room_version (immutable snapshot)
        const newVersionNo = room.publishedVersionNo + 1;

        await tx.insert(schema.roomVersions).values({
          id: nanoid(),
          roomId,
          versionNo: newVersionNo,
          snapshotJson: snapshot as unknown as Record<string, unknown>,
          thumbnailUrl,
        });

        // 8. Update room's publishedVersionNo
        await tx.update(schema.rooms)
          .set({
            publishedVersionNo: newVersionNo,
            updatedAt: new Date(),
          })
          .where(eq(schema.rooms.id, roomId));

        // 9. Materialize room_portals (replace-all pattern: this is a materialized
        //    view of the CURRENT published state, not per-version history. Full
        //    snapshots including portals are preserved in room_versions.snapshot_json.)
        await tx.delete(schema.roomPortals)
          .where(eq(schema.roomPortals.sourceRoomId, roomId));

        const portalRows = (snapshot.portals ?? []).map(portal => ({
          id: nanoid(),
          sourceRoomId: roomId,
          targetRoomId: portal.targetRoomId,
          portalId: portal.id,
          versionNo: newVersionNo,
        }));
        if (portalRows.length > 0) {
          await tx.insert(schema.roomPortals).values(portalRows);
        }

        // 10. Materialize room_asset_links for this version
        await tx.delete(schema.roomAssetLinks)
          .where(and(
            eq(schema.roomAssetLinks.roomId, roomId),
            eq(schema.roomAssetLinks.versionNo, newVersionNo),
          ));

        const assetLinkRows = (snapshot.assetRefs ?? []).map(assetRef => ({
          id: nanoid(),
          roomId,
          assetId: assetRef.assetId,
          versionNo: newVersionNo,
        }));
        if (assetLinkRows.length > 0) {
          await tx.insert(schema.roomAssetLinks).values(assetLinkRows);
        }

        // 11. Version pruning: keep max 20 versions
        const allVersions = await tx.select({
          id: schema.roomVersions.id,
          versionNo: schema.roomVersions.versionNo,
        })
          .from(schema.roomVersions)
          .where(eq(schema.roomVersions.roomId, roomId))
          .orderBy(desc(schema.roomVersions.versionNo));

        if (allVersions.length > 20) {
          const toPrune = allVersions.slice(20);
          const pruneVersionNos = toPrune.map(v => v.versionNo);
          const pruneIds = toPrune.map(v => v.id);

          // Clean up related records for pruned versions
          await tx.delete(schema.roomPortals)
            .where(and(
              eq(schema.roomPortals.sourceRoomId, roomId),
              inArray(schema.roomPortals.versionNo, pruneVersionNos),
            ));

          await tx.delete(schema.roomAssetLinks)
            .where(and(
              eq(schema.roomAssetLinks.roomId, roomId),
              inArray(schema.roomAssetLinks.versionNo, pruneVersionNos),
            ));

          await tx.delete(schema.roomVersions)
            .where(inArray(schema.roomVersions.id, pruneIds));
        }

        return { versionNo: newVersionNo };
      });

      // 12. Redis broadcast (outside transaction for performance)
      const event = JSON.stringify({
        type: 'room.published',
        roomId,
        versionNo: result.versionNo,
        publishedAt: new Date().toISOString(),
      });
      redis.publish(roomChannel(roomId), event).catch(() => {});

      return reply.send({
        versionNo: result.versionNo,
        publishedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const e = err as { status?: number; error?: string; [key: string]: unknown };
      if (e.status) {
        return reply.status(e.status).send({
          error: e.error,
          ...(e.currentRevision !== undefined ? { currentRevision: e.currentRevision } : {}),
          ...(e.hint ? { hint: e.hint } : {}),
        });
      }
      throw err;
    }
  });
}
