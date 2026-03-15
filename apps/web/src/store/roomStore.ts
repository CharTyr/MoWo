import { createStore } from 'zustand/vanilla';
import type { ShapeV1, BehaviorV1, PortalV1, AssetRefV1 } from '@mowo/common';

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
  clear: () => void;
}

const INITIAL_ROOM: Omit<RoomState, 'setRoom' | 'setShapes' | 'addShape' | 'removeShape' | 'updateShape' | 'addBehavior' | 'removeBehavior' | 'clear'> = {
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
  setShapes: (shapes) => set({ shapes }),
  addShape: (shape) => set((s) => ({ shapes: [...s.shapes, shape] })),
  removeShape: (id) => set((s) => ({ shapes: s.shapes.filter((sh) => sh.id !== id) })),
  updateShape: (id, patch) =>
    set((s) => ({
      shapes: s.shapes.map((sh) => (sh.id === id ? { ...sh, ...patch } : sh)),
    })),
  addBehavior: (behavior) => set((s) => ({ behaviors: [...s.behaviors, behavior] })),
  removeBehavior: (id) => set((s) => ({ behaviors: s.behaviors.filter((b) => b.id !== id) })),
  clear: () => set(INITIAL_ROOM),
}));
