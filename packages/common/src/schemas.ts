import { z } from 'zod';

// ── Shape Style ──
export const shapeStyleSchema = z.object({
  strokeColor: z.string(),
  fillColor: z.string(),
  strokeWidth: z.number().min(1).max(20),
  opacity: z.number().min(0).max(1),
  wiggle: z.boolean(),
});

// ── Shape ──
export const shapeV1Schema = z.object({
  id: z.string(),
  type: z.enum(['freehand', 'rectangle', 'ellipse', 'text', 'image']),
  points: z.array(z.array(z.number()).length(2)).max(2000).optional(),
  position: z.object({ x: z.number(), y: z.number() }),
  size: z.object({ width: z.number().min(0), height: z.number().min(0) }),
  rotation: z.number(),
  zIndex: z.number().int(),
  style: shapeStyleSchema,
  locked: z.boolean(),
  content: z.string().max(10000).optional(),
  assetId: z.string().optional(),
  meta: z.record(z.unknown()).optional(),
});
export type ShapeV1 = z.infer<typeof shapeV1Schema>;

// ── Behavior ──
export const behaviorV1Schema = z.object({
  id: z.string(),
  shapeId: z.string(),
  trigger: z.enum(['onClick', 'onHover', 'onDrop', 'onPassword']),
  condition: z.object({ password: z.string().optional() }).optional(),
  action: z.object({
    type: z.enum([
      'playSound',
      'showText',
      'navigate',
      'incrementCounter',
      'revealLayer',
      'toggleVisibility',
    ]),
    params: z.record(z.unknown()),
  }),
  cooldown: z.number().int().min(0),
  enabled: z.boolean(),
  guestTriggerable: z.boolean(),
});
export type BehaviorV1 = z.infer<typeof behaviorV1Schema>;

// ── Portal ──
export const portalV1Schema = z.object({
  id: z.string(),
  shapeId: z.string(),
  targetRoomId: z.string(),
  targetUserId: z.string(),
  style: z.enum(['wiggle-intense', 'glow', 'pulse']),
});
export type PortalV1 = z.infer<typeof portalV1Schema>;

// ── Asset Reference ──
export const assetRefV1Schema = z.object({
  id: z.string(),
  assetId: z.string(),
  type: z.enum(['image', 'audio']),
});
export type AssetRefV1 = z.infer<typeof assetRefV1Schema>;

// ── Room Snapshot ──
// Structural quotas enforced at validation
const MAX_SHAPES = 500;
const MAX_BEHAVIORS = 200;
const MAX_PORTALS = 50;
const MAX_ASSET_REFS = 100;

export const roomSnapshotV1Schema = z.object({
  schemaVersion: z.literal(1),
  bounds: z.object({
    width: z.number().int().max(4000),
    height: z.number().int().max(4000),
  }),
  shapes: z.array(shapeV1Schema).max(MAX_SHAPES),
  behaviors: z.array(behaviorV1Schema).max(MAX_BEHAVIORS),
  portals: z.array(portalV1Schema).max(MAX_PORTALS),
  assetRefs: z.array(assetRefV1Schema).max(MAX_ASSET_REFS),
});
export type RoomSnapshotV1 = z.infer<typeof roomSnapshotV1Schema>;

// ── Avatar ──
export const avatarStrokeSchema = z.object({
  id: z.string(),
  points: z.array(z.array(z.number()).length(2)).max(500),
  style: z.object({
    strokeColor: z.string(),
    strokeWidth: z.number().min(1).max(6),
  }),
});

export const avatarV1Schema = z.object({
  strokes: z.array(avatarStrokeSchema).max(20),
  frameSize: z.object({
    width: z.literal(64),
    height: z.literal(64),
  }),
  backgroundColor: z.string().optional(),
});
export type AvatarV1 = z.infer<typeof avatarV1Schema>;

// ── Structural quota constants (re-exported for server validation) ──
export const QUOTAS = {
  MAX_SHAPES,
  MAX_BEHAVIORS,
  MAX_PORTALS,
  MAX_ASSET_REFS,
  MAX_TOTAL_POINTS: 100_000,
  MAX_SNAPSHOT_BYTES: 2 * 1024 * 1024,
  MAX_AVATAR_PAYLOAD_BYTES: 50 * 1024,
  MAX_AVATAR_STROKES: 20,
  MAX_POINTS_PER_STROKE: 500,
  MAX_POINTS_PER_AVATAR_STROKE: 500,
  MAX_POINTS_PER_FREEHAND_SHAPE: 2000,
  AVATAR_FRAME_SIZE: 64,
} as const;
