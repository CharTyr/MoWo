import { createStore } from 'zustand/vanilla';

export interface VisitorPresence {
  userId: string;
  handle: string;
  displayName: string;
  avatarPngUrl: string | null;
}

export interface CursorPosition {
  userId: string;
  handle: string;
  x: number;
  y: number;
}

export interface PresenceState {
  visitors: VisitorPresence[];
  cursors: Map<string, CursorPosition>;

  setVisitors: (visitors: VisitorPresence[]) => void;
  addVisitor: (visitor: VisitorPresence) => void;
  removeVisitor: (userId: string) => void;
  updateCursors: (batch: CursorPosition[]) => void;
  clear: () => void;
}

export const presenceStore = createStore<PresenceState>((set) => ({
  visitors: [],
  cursors: new Map(),

  setVisitors: (visitors) => set({ visitors }),
  addVisitor: (visitor) => set((s) => ({
    visitors: s.visitors.some((v) => v.userId === visitor.userId)
      ? s.visitors
      : [...s.visitors, visitor],
  })),
  removeVisitor: (userId) => set((s) => ({
    visitors: s.visitors.filter((v) => v.userId !== userId),
    cursors: (() => { const m = new Map(s.cursors); m.delete(userId); return m; })(),
  })),
  updateCursors: (batch) => set((s) => {
    const next = new Map(s.cursors);
    for (const c of batch) next.set(c.userId, c);
    return { cursors: next };
  }),
  clear: () => set({ visitors: [], cursors: new Map() }),
}));
