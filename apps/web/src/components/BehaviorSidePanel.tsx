import { useState, useSyncExternalStore } from 'react';
import type { BehaviorV1 } from '@mowo/common';
import { roomStore } from '../store/roomStore';
import { selectionStore } from '../store/selectionStore';
import { undoRedo, AddBehaviorCommand, DeleteBehaviorCommand } from '../engine/UndoRedo';

const TRIGGERS: BehaviorV1['trigger'][] = ['onClick', 'onHover', 'onDrop', 'onPassword'];
const ACTION_TYPES: BehaviorV1['action']['type'][] = [
  'playSound', 'showText', 'navigate', 'incrementCounter', 'revealLayer', 'toggleVisibility',
];

let behaviorIdCounter = 0;

function useStore<S, T>(store: { subscribe: (cb: () => void) => () => void; getState: () => S }, selector: (s: S) => T): T {
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()));
}

export function BehaviorSidePanel() {
  const selectedIds = useStore(selectionStore, (s) => s.selectedIds);
  const behaviors = useStore(roomStore, (s) => s.behaviors);
  const shapes = useStore(roomStore, (s) => s.shapes);

  const selectedId = selectedIds.size === 1 ? [...selectedIds][0] : null;
  const selectedShape = selectedId ? shapes.find((s) => s.id === selectedId) : null;
  const shapeBehaviors = selectedId ? behaviors.filter((b) => b.shapeId === selectedId) : [];

  if (!selectedShape) {
    return (
      <div style={styles.panel}>
        <p style={styles.hint}>Select a shape to edit behaviors</p>
      </div>
    );
  }

  return (
    <div style={styles.panel}>
      <h3 style={styles.title}>Behaviors — {selectedShape.type}</h3>

      {/* Existing behaviors */}
      {shapeBehaviors.map((b) => (
        <BehaviorRow key={b.id} behavior={b} />
      ))}

      {/* Add behavior */}
      <AddBehaviorForm shapeId={selectedShape.id} />
    </div>
  );
}

function BehaviorRow({ behavior }: { behavior: BehaviorV1 }) {
  const handleDelete = () => {
    undoRedo.execute(new DeleteBehaviorCommand(behavior));
  };

  return (
    <div style={styles.row}>
      <span style={styles.trigger}>{behavior.trigger}</span>
      <span style={styles.arrow}>→</span>
      <span style={styles.action}>{behavior.action.type}</span>
      <button onClick={handleDelete} style={styles.deleteBtn} title="Remove">✕</button>
    </div>
  );
}

function AddBehaviorForm({ shapeId }: { shapeId: string }) {
  const [trigger, setTrigger] = useState<BehaviorV1['trigger']>('onClick');
  const [actionType, setActionType] = useState<BehaviorV1['action']['type']>('showText');
  const [paramText, setParamText] = useState('Hello!');

  const handleAdd = () => {
    const params = buildParams(actionType, paramText, shapeId);
    const behavior: BehaviorV1 = {
      id: `behavior_${Date.now()}_${behaviorIdCounter++}`,
      shapeId,
      trigger,
      action: { type: actionType, params },
      cooldown: 200,
      enabled: true,
      guestTriggerable: true,
    };
    undoRedo.execute(new AddBehaviorCommand(behavior));
    setParamText('');
  };

  return (
    <div style={styles.form}>
      <div style={styles.formRow}>
        <label style={styles.label}>Trigger</label>
        <select value={trigger} onChange={(e) => setTrigger(e.target.value as BehaviorV1['trigger'])} style={styles.select}>
          {TRIGGERS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div style={styles.formRow}>
        <label style={styles.label}>Action</label>
        <div style={styles.grid}>
          {ACTION_TYPES.map((a) => (
            <button
              key={a}
              onClick={() => setActionType(a)}
              style={{ ...styles.gridBtn, ...(actionType === a ? styles.gridBtnActive : {}) }}
            >
              {actionLabel(a)}
            </button>
          ))}
        </div>
      </div>

      {/* Parameter input */}
      {needsTextParam(actionType) && (
        <div style={styles.formRow}>
          <label style={styles.label}>{paramLabel(actionType)}</label>
          <input
            value={paramText}
            onChange={(e) => setParamText(e.target.value)}
            style={styles.input}
            placeholder={paramPlaceholder(actionType)}
          />
        </div>
      )}

      <button onClick={handleAdd} style={styles.addBtn}>+ Add Behavior</button>
    </div>
  );
}

function buildParams(type: string, text: string, shapeId: string): Record<string, unknown> {
  switch (type) {
    case 'showText': return { text };
    case 'playSound': return { url: text };
    case 'navigate': return { targetRoomId: text };
    case 'incrementCounter': return { key: text || shapeId };
    case 'revealLayer': return { targetShapeId: text };
    case 'toggleVisibility': return { targetShapeId: text };
    default: return {};
  }
}

function needsTextParam(type: string): boolean {
  return ['showText', 'playSound', 'navigate', 'incrementCounter', 'revealLayer', 'toggleVisibility'].includes(type);
}

function paramLabel(type: string): string {
  switch (type) {
    case 'showText': return 'Text';
    case 'playSound': return 'Audio URL';
    case 'navigate': return 'Target Room ID';
    case 'incrementCounter': return 'Counter Key';
    case 'revealLayer':
    case 'toggleVisibility': return 'Target Shape ID';
    default: return 'Value';
  }
}

function paramPlaceholder(type: string): string {
  switch (type) {
    case 'showText': return 'Hello world!';
    case 'playSound': return 'https://...';
    case 'navigate': return 'room-id';
    default: return '';
  }
}

function actionLabel(type: string): string {
  const labels: Record<string, string> = {
    playSound: '🔊 Sound',
    showText: '💬 Text',
    navigate: '🚪 Portal',
    incrementCounter: '🔢 Count',
    revealLayer: '👁 Reveal',
    toggleVisibility: '👻 Toggle',
  };
  return labels[type] ?? type;
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    position: 'fixed',
    right: 0,
    top: 0,
    bottom: 0,
    width: 280,
    background: '#fff',
    borderLeft: '1px solid #e0e0e0',
    padding: 16,
    overflowY: 'auto',
    zIndex: 90,
    fontFamily: '"Patrick Hand", cursive, sans-serif',
    fontSize: 14,
  },
  title: { margin: '0 0 12px', fontSize: 16 },
  hint: { color: '#999', textAlign: 'center', marginTop: 40 },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 8px',
    background: '#f7f7f7',
    borderRadius: 6,
    marginBottom: 6,
  },
  trigger: { color: '#4A90D9', fontWeight: 600, fontSize: 12 },
  arrow: { color: '#aaa' },
  action: { flex: 1, fontSize: 12 },
  deleteBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: '#e44',
    fontSize: 14,
    padding: '0 4px',
  },
  form: {
    marginTop: 16,
    padding: '12px',
    background: '#fafafa',
    borderRadius: 8,
    border: '1px dashed #ddd',
  },
  formRow: { marginBottom: 8 },
  label: { display: 'block', fontSize: 11, color: '#666', marginBottom: 2 },
  select: { width: '100%', padding: '4px 6px', borderRadius: 4, border: '1px solid #ccc', fontSize: 13 },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 },
  gridBtn: {
    padding: '4px 2px',
    fontSize: 11,
    border: '1px solid #ddd',
    borderRadius: 4,
    background: '#fff',
    cursor: 'pointer',
    textAlign: 'center',
  },
  gridBtnActive: { border: '1px solid #4A90D9', background: '#E8F0FE' },
  input: { width: '100%', padding: '4px 6px', borderRadius: 4, border: '1px solid #ccc', fontSize: 13, boxSizing: 'border-box' },
  addBtn: {
    width: '100%',
    padding: '6px',
    background: '#4A90D9',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 13,
    marginTop: 8,
  },
};
