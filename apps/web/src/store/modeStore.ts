import { createStore } from 'zustand/vanilla';

export type RoomMode = 'edit' | 'visit';

export interface ModeState {
  mode: RoomMode;
  isOwner: boolean;
  setMode: (mode: RoomMode) => void;
  setOwner: (isOwner: boolean) => void;
}

export const modeStore = createStore<ModeState>((set) => ({
  mode: 'visit',
  isOwner: false,
  setMode: (mode) => set({ mode }),
  setOwner: (isOwner) => set({ isOwner, mode: isOwner ? 'edit' : 'visit' }),
}));
