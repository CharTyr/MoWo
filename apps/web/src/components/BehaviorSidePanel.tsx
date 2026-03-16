import { useState, useSyncExternalStore } from 'react';
import type { BehaviorV1 } from '@mowo/common';
import { roomStore } from '../store/roomStore';
import { selectionStore } from '../store/selectionStore';
import { undoRedo, AddBehaviorCommand, BatchCommand, DeleteBehaviorCommand } from '../engine/UndoRedo';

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

  const targetShapeIds = resolveBehaviorTargetIds(Array.from(selectedIds), shapes);
  const selectedShape = targetShapeIds[0]
    ? shapes.find((shape) => shape.id === targetShapeIds[0]) ?? null
    : null;
  const shapeBehaviors = behaviors.filter((b) => targetShapeIds.includes(b.shapeId));
  const groupedBehaviors = groupBehaviors(shapeBehaviors);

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
      {groupedBehaviors.map((group) => (
        <BehaviorRow key={group.key} group={group} />
      ))}

      {/* Add behavior */}
      <AddBehaviorForm shapeIds={targetShapeIds} />
    </div>
  );
}

function resolveBehaviorTargetIds(selectedIds: string[], shapes: ReturnType<typeof roomStore.getState>['shapes']) {
  if (selectedIds.length === 0) return [];

  if (selectedIds.length === 1) {
    return selectedIds;
  }

  const selectedShapes = shapes.filter((shape) => selectedIds.includes(shape.id));
  if (selectedShapes.length !== selectedIds.length) return [];

  const groupId = typeof selectedShapes[0]?.meta?.groupId === 'string'
    ? selectedShapes[0].meta.groupId
    : null;
  if (!groupId) return [];

  const allSameGroup = selectedShapes.every((shape) => shape.meta?.groupId === groupId);
  if (!allSameGroup) return [];

  return [...selectedShapes]
    .sort((a, b) => a.zIndex - b.zIndex)
    .map((shape) => shape.id);
}

function BehaviorRow({ group }: { group: GroupedBehavior }) {
  const handleDelete = () => {
    const commands = group.behaviors.map((behavior) => new DeleteBehaviorCommand(behavior));
    if (commands.length === 1) {
      undoRedo.execute(commands[0]);
    } else {
      undoRedo.execute(new BatchCommand(commands));
    }
  };

  return (
    <div style={styles.row}>
      <span style={styles.trigger}>{group.behavior.trigger}</span>
      <span style={styles.arrow}>→</span>
      <span style={styles.action}>{group.behavior.action.type}</span>
      {group.behaviors.length > 1 ? <span style={styles.groupCount}>×{group.behaviors.length}</span> : null}
      <button onClick={handleDelete} style={styles.deleteBtn} title="Remove">✕</button>
    </div>
  );
}

function AddBehaviorForm({ shapeIds }: { shapeIds: string[] }) {
  const [trigger, setTrigger] = useState<BehaviorV1['trigger']>('onClick');
  const [actionType, setActionType] = useState<BehaviorV1['action']['type']>('showText');
  const [paramText, setParamText] = useState('Hello!');

  const handleAdd = () => {
    const commands = shapeIds.map((shapeId) => {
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
      return new AddBehaviorCommand(behavior);
    });

    if (commands.length === 1) {
      undoRedo.execute(commands[0]);
    } else if (commands.length > 1) {
      undoRedo.execute(new BatchCommand(commands));
    }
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

interface GroupedBehavior {
  key: string;
  behavior: BehaviorV1;
  behaviors: BehaviorV1[];
}

function groupBehaviors(behaviors: BehaviorV1[]): GroupedBehavior[] {
  const groups = new Map<string, GroupedBehavior>();

  for (const behavior of behaviors) {
    const key = [
      behavior.trigger,
      behavior.action.type,
      JSON.stringify(behavior.action.params),
      behavior.cooldown,
      behavior.enabled,
      behavior.guestTriggerable,
    ].join('::');

    const existing = groups.get(key);
    if (existing) {
      existing.behaviors.push(behavior);
      continue;
    }

    groups.set(key, {
      key,
      behavior,
      behaviors: [behavior],
    });
  }

  return Array.from(groups.values());
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    position: 'relative',
    flex: 1,
    minHeight: 0,
    width: 280,
    background: 'var(--surface-white)',
    border: '1.5px solid var(--blueprint-line-strong)',
    borderRadius: 'var(--radius-2xl)',
    padding: 'var(--space-4)',
    overflowY: 'auto',
    zIndex: 'var(--z-panel)',
    fontFamily: 'var(--font-ui)',
    fontSize: 'var(--text-sm)',
  },
  title: { margin: '0 0 var(--space-3)', fontSize: 'var(--text-base)', fontFamily: 'var(--font-display)', fontWeight: 700 },
  hint: { color: 'var(--text-tertiary)', textAlign: 'center', marginTop: 'var(--space-10)', fontFamily: 'var(--font-body)' },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: 'var(--space-2) var(--space-3)',
    background: 'var(--surface-secondary)',
    borderRadius: 'var(--radius-md)',
    marginBottom: 'var(--space-2)',
  },
  trigger: { color: 'var(--blueprint)', fontWeight: 600, fontSize: 'var(--text-xs)', fontFamily: 'var(--font-mono)' },
  arrow: { color: 'var(--text-tertiary)' },
  action: { flex: 1, fontSize: 'var(--text-xs)' },
  groupCount: {
    fontSize: 'var(--text-xs)',
    color: 'var(--text-tertiary)',
    fontFamily: 'var(--font-mono)',
  },
  deleteBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--error)',
    fontSize: 'var(--text-sm)',
    padding: '0 var(--space-1)',
  },
  form: {
    marginTop: 'var(--space-4)',
    padding: 'var(--space-3)',
    background: 'var(--surface-secondary)',
    borderRadius: 'var(--radius-lg)',
    border: '1px dashed var(--blueprint-line)',
  },
  formRow: { marginBottom: 'var(--space-2)' },
  label: { display: 'block', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', marginBottom: 'var(--space-1)', fontFamily: 'var(--font-mono)' },
  select: { width: '100%', padding: 'var(--space-1) var(--space-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--surface-deep)', fontSize: 'var(--text-sm)', fontFamily: 'var(--font-ui)' },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-1)' },
  gridBtn: {
    padding: 'var(--space-1) var(--space-1)',
    fontSize: 'var(--text-xs)',
    border: '1px solid var(--surface-deep)',
    borderRadius: 'var(--radius-sm)',
    background: 'var(--surface-white)',
    cursor: 'pointer',
    textAlign: 'center',
    fontFamily: 'var(--font-ui)',
    transition: 'all var(--dur-fast) var(--ease-out)',
  },
  gridBtnActive: { border: '1px solid var(--blueprint)', background: 'var(--blueprint-tint)', color: 'var(--blueprint)' },
  input: { width: '100%', padding: 'var(--space-1) var(--space-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--surface-deep)', fontSize: 'var(--text-sm)', boxSizing: 'border-box', fontFamily: 'var(--font-ui)' },
  addBtn: {
    width: '100%',
    padding: 'var(--space-2)',
    background: 'var(--btn-fill)',
    color: 'var(--surface-secondary)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    fontSize: 'var(--text-sm)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 600,
    marginTop: 'var(--space-2)',
    transition: 'background var(--dur-fast) var(--ease-out)',
  },
};
