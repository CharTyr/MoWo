import { createStore } from 'zustand/vanilla';
import type { ShapeV1, BehaviorV1, PortalV1, AssetRefV1 } from '@mowo/common';

const MIN_WORLD = -500;
const MAX_WORLD = 4500;

export interface RoomState {
  roomId: string | null;
  title: string;
  description: string;
  backgroundColor: string;
  isPublic: boolean;
  guestInteractionsEnabled: boolean;
  draftRevision: number;
  publishedVersionNo: number;
  shapes: ShapeV1[];
  behaviors: BehaviorV1[];
  portals: PortalV1[];
  assetRefs: AssetRefV1[];

  setRoom: (data: Partial<RoomState>) => void;
  setShapes: (shapes: ShapeV1[]) => void;
  addShape: (shape: ShapeV1) => void;
  removeShape: (id: string) => void;
  updateShape: (id: string, patch: Partial<ShapeV1>) => void;
  addBehavior: (behavior: BehaviorV1) => void;
  removeBehavior: (id: string) => void;
  addPortal: (portal: PortalV1) => void;
  removePortal: (id: string) => void;
  clear: () => void;
}

const INITIAL_ROOM: Omit<RoomState, 'setRoom' | 'setShapes' | 'addShape' | 'removeShape' | 'updateShape' | 'addBehavior' | 'removeBehavior' | 'addPortal' | 'removePortal' | 'clear'> = {
  roomId: null,
  title: '',
  description: '',
  backgroundColor: '#ffffff',
  isPublic: true,
  guestInteractionsEnabled: true,
  draftRevision: 0,
  publishedVersionNo: 0,
  shapes: [],
  behaviors: [],
  portals: [],
  assetRefs: [],
};

export const roomStore = createStore<RoomState>((set) => ({
  ...INITIAL_ROOM,

  setRoom: (data) => set(data),
  setShapes: (shapes) => set({ shapes: shapes.map((shape) => clampShapeToWorld(shape)) }),
  addShape: (shape) => set((s) => ({ shapes: [...s.shapes, clampShapeToWorld(shape)] })),
  removeShape: (id) => set((s) => ({
    shapes: s.shapes.filter((sh) => sh.id !== id),
    // Cascade: remove behaviors and portals referencing this shape
    behaviors: s.behaviors.filter((b) => b.shapeId !== id && !(b.action.type === 'toggleVisibility' && (b.action.params as Record<string, unknown>).targetShapeId === id)),
    portals: s.portals.filter((p) => p.shapeId !== id),
  })),
  updateShape: (id, patch) =>
    set((s) => ({
      shapes: s.shapes.map((sh) => {
        if (sh.id !== id) return sh;

        const next = clampShapeToWorld({ ...sh, ...patch });

        if (patch.position && sh.type === 'freehand' && sh.points && !patch.points) {
          const dx = next.position.x - sh.position.x;
          const dy = next.position.y - sh.position.y;
          next.points = sh.points.map(([x, y]) => [x + dx, y + dy]);
        }

        return clampShapeToWorld(next);
      }),
    })),
  addBehavior: (behavior) => set((s) => ({ behaviors: [...s.behaviors, behavior] })),
  removeBehavior: (id) => set((s) => ({ behaviors: s.behaviors.filter((b) => b.id !== id) })),
  addPortal: (portal) => set((s) => ({ portals: [...s.portals, portal] })),
  removePortal: (id) => set((s) => ({ portals: s.portals.filter((p) => p.id !== id) })),
  clear: () => set(INITIAL_ROOM),
}));

function clampShapeToWorld(shape: ShapeV1): ShapeV1 {
  const maxX = MAX_WORLD - shape.size.width;
  const maxY = MAX_WORLD - shape.size.height;
  const x = Math.min(maxX, Math.max(MIN_WORLD, shape.position.x));
  const y = Math.min(maxY, Math.max(MIN_WORLD, shape.position.y));
  const dx = x - shape.position.x;
  const dy = y - shape.position.y;

  if (dx === 0 && dy === 0) {
    return shape;
  }

  return {
    ...shape,
    position: { x, y },
    points: shape.points?.map(([px, py]) => [px + dx, py + dy]),
  };
}
