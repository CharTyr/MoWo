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

const COLORS = [
  '#2D2926', '#6B5E54', '#A69888', '#D4C8BC', '#FFF8F0', // Row 1 (基础)
  '#D94F4F', '#E8873C', '#F2C94C', '#E06B8D', '#C74B8A', // Row 2 (暖色)
  '#4A90D9', '#5BAE7C', '#8B6FC0', '#4DB6AC', '#5C7AEA', // Row 3 (冷色)
  '#F4A4B8', '#F9D09B', '#A8D8B9', '#A4C4E8', '#C4AAD8'  // Row 4 (柔和)
];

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
    <div className="sketchy-card" style={styles.container}>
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
            className={activeTool === tool.id ? 'sketchy-border' : ''}
          >
            {tool.label}
          </button>
        ))}
      </div>

      {/* Divider */}
      <div style={styles.divider} />

      {/* Stroke color picker */}
      <div style={styles.section} className="color-grid">
        {COLORS.map((color) => (
          <button
            key={color}
            onClick={() => toolStore.getState().setStrokeColor(color)}
            style={{
              ...styles.colorBtn,
              backgroundColor: color,
              ...(strokeColor === color ? styles.colorBtnActive : {}),
            }}
            className={strokeColor === color ? 'sketchy-border' : ''}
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
    bottom: 'var(--space-4)',
    left: 'var(--space-4)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 'var(--space-3)',
    padding: 'var(--space-4)',
    zIndex: 'var(--z-toolbar)',
    width: 140,
  },
  section: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--space-1)',
  },
  toolBtn: {
    width: 36,
    height: 36,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    fontSize: 'var(--text-lg)',
    fontFamily: 'var(--font-body)',
  },
  toolBtnActive: {
    background: 'var(--crayon-blue-soft)',
  },
  colorBtn: {
    width: 18,
    height: 18,
    borderRadius: '50%',
    border: '1.5px solid var(--ink-faint)',
    cursor: 'pointer',
    padding: 0,
  },
  colorBtnActive: {
    transform: 'scale(1.2)',
    borderColor: 'var(--ink)',
  },
  divider: {
    width: '100%',
    height: 1,
    background: 'var(--ink-faint)',
    opacity: 0.3,
  },
  label: {
    fontSize: 'var(--text-xs)',
    color: 'var(--ink-soft)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 'bold',
  },
  slider: {
    width: '100%',
    accentColor: 'var(--crayon-blue)',
  },
};
