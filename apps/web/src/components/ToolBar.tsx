import { useState, useSyncExternalStore } from 'react';
import { toolStore, type ToolType } from '../store/toolStore';
import { undoRedo } from '../engine/UndoRedo';

const TOOLS: { id: ToolType; label: string; key: string }[] = [
  { id: 'select', label: 'V', key: 'v' },
  { id: 'pencil', label: '✏', key: 'p' },
  { id: 'rectangle', label: '▭', key: 'r' },
  { id: 'ellipse', label: '○', key: 'e' },
  { id: 'text', label: 'T', key: 't' },
  { id: 'eraser', label: '✕', key: 'x' },
];

const COLORS = ['#000000', '#FF3B30', '#FF9500', '#FFCC00', '#34C759', '#007AFF', '#5856D6', '#AF52DE', '#FF2D55', '#8E8E93'];

function useToolStore<T>(selector: (s: ReturnType<typeof toolStore.getState>) => T): T {
  return useSyncExternalStore(
    toolStore.subscribe,
    () => selector(toolStore.getState()),
  );
}

export function ToolBar() {
  const activeTool = useToolStore((s) => s.activeTool);
  const strokeColor = useToolStore((s) => s.strokeColor);
  const strokeWidth = useToolStore((s) => s.strokeWidth);
  const wiggleEnabled = useToolStore((s) => s.wiggleEnabled);
  const fillColor = useToolStore((s) => s.fillColor);

  return (
    <div style={styles.container}>
      {/* Tool buttons */}
      <div style={styles.section}>
        {TOOLS.map((tool) => (
          <button
            key={tool.id}
            onClick={() => toolStore.getState().setTool(tool.id)}
            style={{
              ...styles.toolBtn,
              ...(activeTool === tool.id ? styles.toolBtnActive : {}),
            }}
            title={`${tool.id} (${tool.key})`}
          >
            {tool.label}
          </button>
        ))}
      </div>

      {/* Divider */}
      <div style={styles.divider} />

      {/* Stroke color picker */}
      <div style={styles.section}>
        {COLORS.map((color) => (
          <button
            key={color}
            onClick={() => toolStore.getState().setStrokeColor(color)}
            style={{
              ...styles.colorBtn,
              backgroundColor: color,
              ...(strokeColor === color ? styles.colorBtnActive : {}),
            }}
          />
        ))}
      </div>

      {/* Divider */}
      <div style={styles.divider} />

      {/* Stroke width slider */}
      <div style={styles.section}>
        <label style={styles.label}>{strokeWidth}px</label>
        <input
          type="range"
          min={1}
          max={20}
          value={strokeWidth}
          onChange={(e) => toolStore.getState().setStrokeWidth(Number(e.target.value))}
          style={styles.slider}
        />
      </div>

      {/* Wiggle toggle */}
      <div style={styles.section}>
        <label style={styles.label}>
          <input
            type="checkbox"
            checked={wiggleEnabled}
            onChange={(e) => toolStore.getState().setWiggleEnabled(e.target.checked)}
          />
          {' ~wiggle~'}
        </label>
      </div>

      {/* Divider */}
      <div style={styles.divider} />

      {/* Undo/Redo */}
      <div style={styles.section}>
        <button onClick={() => undoRedo.undo()} style={styles.toolBtn} title="Undo (Ctrl+Z)">↩</button>
        <button onClick={() => undoRedo.redo()} style={styles.toolBtn} title="Redo (Ctrl+Y)">↪</button>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'fixed',
    top: 12,
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '6px 12px',
    background: '#fff',
    borderRadius: 12,
    boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
    zIndex: 100,
    fontFamily: '"Patrick Hand", cursive, sans-serif',
    fontSize: 14,
  },
  section: {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
  },
  toolBtn: {
    width: 32,
    height: 32,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid transparent',
    borderRadius: 6,
    background: 'transparent',
    cursor: 'pointer',
    fontSize: 16,
  },
  toolBtnActive: {
    background: '#E8F0FE',
    border: '1px solid #4A90D9',
  },
  colorBtn: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    border: '2px solid transparent',
    cursor: 'pointer',
    padding: 0,
  },
  colorBtnActive: {
    border: '2px solid #333',
    boxShadow: '0 0 0 1px #fff',
  },
  divider: {
    width: 1,
    height: 24,
    background: '#e0e0e0',
    margin: '0 4px',
  },
  label: {
    fontSize: 12,
    color: '#666',
    whiteSpace: 'nowrap',
  },
  slider: {
    width: 60,
  },
};
