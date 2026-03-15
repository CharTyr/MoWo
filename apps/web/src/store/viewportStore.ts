import { createStore } from 'zustand/vanilla';

export interface ViewportState {
  zoom: number;
  offsetX: number;
  offsetY: number;

  setViewport: (data: Partial<ViewportState>) => void;
  reset: () => void;
}

export const viewportStore = createStore<ViewportState>((set) => ({
  zoom: 1,
  offsetX: 0,
  offsetY: 0,

  setViewport: (data) => set(data),
  reset: () => set({ zoom: 1, offsetX: 0, offsetY: 0 }),
}));
