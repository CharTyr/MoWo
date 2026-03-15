import { createStore } from 'zustand/vanilla';

export interface SelectionState {
  selectedIds: Set<string>;
  isDragging: boolean;
  transformHandle: string | null;

  select: (id: string) => void;
  toggleSelect: (id: string) => void;
  selectMultiple: (ids: string[]) => void;
  clearSelection: () => void;
  setDragging: (dragging: boolean) => void;
  setTransformHandle: (handle: string | null) => void;
}

export const selectionStore = createStore<SelectionState>((set) => ({
  selectedIds: new Set<string>(),
  isDragging: false,
  transformHandle: null,

  select: (id) => set({ selectedIds: new Set([id]) }),
  toggleSelect: (id) =>
    set((s) => {
      const next = new Set(s.selectedIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { selectedIds: next };
    }),
  selectMultiple: (ids) => set({ selectedIds: new Set(ids) }),
  clearSelection: () => set({ selectedIds: new Set(), transformHandle: null }),
  setDragging: (dragging) => set({ isDragging: dragging }),
  setTransformHandle: (handle) => set({ transformHandle: handle }),
}));
