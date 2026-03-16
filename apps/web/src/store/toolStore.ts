import { createStore } from 'zustand/vanilla';

export type ToolType = 'select' | 'pencil' | 'rectangle' | 'ellipse' | 'text' | 'eraser';
export type EraserMode = 'shape' | 'brush';

export interface ToolState {
  activeTool: ToolType;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  wiggleEnabled: boolean;
  eraserMode: EraserMode;

  setTool: (tool: ToolType) => void;
  setStrokeColor: (color: string) => void;
  setFillColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setWiggleEnabled: (enabled: boolean) => void;
  setEraserMode: (mode: EraserMode) => void;
}

export const toolStore = createStore<ToolState>((set) => ({
  activeTool: 'select',
  strokeColor: '#1C1917',
  fillColor: 'transparent',
  strokeWidth: 2,
  wiggleEnabled: true,
  eraserMode: 'shape',

  setTool: (tool) => set({ activeTool: tool }),
  setStrokeColor: (color) => set({ strokeColor: color }),
  setFillColor: (color) => set({ fillColor: color }),
  setStrokeWidth: (width) => set({ strokeWidth: Math.min(20, Math.max(1, width)) }),
  setWiggleEnabled: (enabled) => set({ wiggleEnabled: enabled }),
  setEraserMode: (mode) => set({ eraserMode: mode }),
}));
