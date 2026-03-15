import { type RoomSnapshotV1, roomSnapshotV1Schema, QUOTAS } from '@mowo/common';

export type SnapshotValidationResult =
  | { ok: true; snapshot: RoomSnapshotV1 }
  | { ok: false; error: string };

export function validateSnapshot(raw: unknown): SnapshotValidationResult {
  const parsed = roomSnapshotV1Schema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid snapshot' };
  }

  const snapshot = parsed.data;

  // Total points across all freehand shapes
  let totalPoints = 0;
  for (const shape of snapshot.shapes) {
    if (shape.points) {
      totalPoints += shape.points.length;
    }
  }
  if (totalPoints > QUOTAS.MAX_TOTAL_POINTS) {
    return { ok: false, error: `Total points ${totalPoints} exceeds limit ${QUOTAS.MAX_TOTAL_POINTS}` };
  }

  // Referential integrity
  const shapeIds = new Set(snapshot.shapes.map((s) => s.id));
  const assetRefIds = new Set(snapshot.assetRefs.map((a) => a.assetId));

  for (const behavior of snapshot.behaviors) {
    if (!shapeIds.has(behavior.shapeId)) {
      return { ok: false, error: `Behavior ${behavior.id} references missing shape ${behavior.shapeId}` };
    }
    if (behavior.action.type === 'toggleVisibility') {
      const targetId = behavior.action.params.targetShapeId as string | undefined;
      if (targetId && !shapeIds.has(targetId)) {
        return { ok: false, error: `toggleVisibility targets missing shape ${targetId}` };
      }
    }
    if (behavior.action.type === 'playSound') {
      const assetId = behavior.action.params.assetId as string | undefined;
      if (assetId && !assetRefIds.has(assetId)) {
        return { ok: false, error: `playSound references missing asset ${assetId}` };
      }
    }
  }

  for (const portal of snapshot.portals) {
    if (!shapeIds.has(portal.shapeId)) {
      return { ok: false, error: `Portal ${portal.id} references missing shape ${portal.shapeId}` };
    }
  }

  // Image shapes must reference existing assets
  for (const shape of snapshot.shapes) {
    if (shape.type === 'image' && shape.assetId && !assetRefIds.has(shape.assetId)) {
      return { ok: false, error: `Image shape ${shape.id} references missing asset ${shape.assetId}` };
    }
  }

  return { ok: true, snapshot };
}

// Byte size check (call on JSON.stringify result)
export function checkSnapshotSize(json: string): boolean {
  return Buffer.byteLength(json, 'utf8') <= QUOTAS.MAX_SNAPSHOT_BYTES;
}
