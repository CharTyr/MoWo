import { useSyncExternalStore } from 'react';
import { toolStore, type ToolType } from '../store/toolStore';
import { undoRedo } from '../engine/UndoRedo';
import { clearCanvas, mergeSelectedShapes } from '../engine/tools';
import { selectionStore } from '../store/selectionStore';

const TOOLS: { id: ToolType; label: string; key: string }[] = [
  { id: 'select', label: 'V', key: 'v' },
  { id: 'pencil', label: '✏', key: 'p' },
  { id: 'rectangle', label: '▭', key: 'r' },
  { id: 'ellipse', label: '○', key: 'e' },
  { id: 'text', label: 'T', key: 't' },
  { id: 'eraser', label: '✕', key: 'x' },
];

const COLORS = [
  '#1C1917', '#57534E', '#A8A29E', '#D6D3D1', '#F5F0E8', // Row 1 (base tones)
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
  const eraserMode = useToolStore((s) => s.eraserMode);
  const selectedCount = useSyncExternalStore(
    selectionStore.subscribe,
    () => selectionStore.getState().selectedIds.size,
  );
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

      {activeTool === 'eraser' ? (
        <div style={styles.section}>
          <button
            onClick={() => toolStore.getState().setEraserMode('shape')}
            style={{
              ...styles.modeBtn,
              ...(eraserMode === 'shape' ? styles.modeBtnActive : {}),
            }}
            title="整条删除"
          >
            整条
          </button>
          <button
            onClick={() => toolStore.getState().setEraserMode('brush')}
            style={{
              ...styles.modeBtn,
              ...(eraserMode === 'brush' ? styles.modeBtnActive : {}),
            }}
            title="按笔刷擦除"
          >
            笔刷
          </button>
        </div>
      ) : null}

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

      <div style={styles.section}>
        <button
          onClick={() => mergeSelectedShapes()}
          style={styles.actionBtn}
          disabled={selectedCount < 2}
          title="合并选中物件"
        >
          合并
        </button>
        <button
          onClick={() => clearCanvas()}
          style={styles.actionBtnDanger}
          title="清空画布"
        >
          清空
        </button>
      </div>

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
    fontFamily: 'var(--font-ui)',
    borderRadius: 'var(--radius-md)',
    color: 'var(--text-secondary)',
    transition: 'all var(--dur-fast) var(--ease-out)',
  },
  toolBtnActive: {
    background: 'var(--blueprint-tint)',
    color: 'var(--blueprint)',
  },
  colorBtn: {
    width: 18,
    height: 18,
    borderRadius: '50%',
    border: '1.5px solid var(--surface-deep)',
    cursor: 'pointer',
    padding: 0,
    transition: 'transform var(--dur-fast) var(--ease-spring)',
  },
  colorBtnActive: {
    transform: 'scale(1.2)',
    borderColor: 'var(--text-primary)',
  },
  divider: {
    width: '100%',
    height: 1,
    background: 'var(--surface-deep)',
  },
  label: {
    fontSize: 'var(--text-xs)',
    color: 'var(--text-secondary)',
    fontFamily: 'var(--font-mono)',
    fontWeight: 500,
  },
  slider: {
    width: '100%',
    accentColor: 'var(--blueprint)',
  },
  modeBtn: {
    minWidth: 48,
    height: 28,
    borderRadius: 'var(--radius-full)',
    border: '1px solid var(--surface-deep)',
    background: 'rgba(255,255,255,0.84)',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
    fontFamily: 'var(--font-ui)',
    fontSize: 'var(--text-xs)',
  },
  modeBtnActive: {
    background: 'var(--blueprint-tint)',
    color: 'var(--blueprint)',
    borderColor: 'var(--blueprint-line-strong)',
  },
  actionBtn: {
    minWidth: 48,
    height: 30,
    borderRadius: 'var(--radius-full)',
    border: '1px solid var(--surface-deep)',
    background: 'rgba(255,255,255,0.9)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    fontFamily: 'var(--font-ui)',
    fontSize: 'var(--text-xs)',
    fontWeight: 700,
  },
  actionBtnDanger: {
    minWidth: 48,
    height: 30,
    borderRadius: 'var(--radius-full)',
    border: '1px solid rgba(220,38,38,0.25)',
    background: 'rgba(220,38,38,0.08)',
    color: '#B91C1C',
    cursor: 'pointer',
    fontFamily: 'var(--font-ui)',
    fontSize: 'var(--text-xs)',
    fontWeight: 700,
  },
};
