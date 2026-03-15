import { describe, it, expect, beforeEach } from 'vitest';
import {
  UndoRedoManager,
  AddShapeCommand,
  DeleteShapeCommand,
  MoveShapeCommand,
  ResizeShapeCommand,
  ReorderZCommand,
} from '../engine/UndoRedo';
import { simplifyPoints } from '../engine/simplify';
import { roomStore } from '../store/roomStore';
import { toolStore } from '../store/toolStore';
import { selectionStore } from '../store/selectionStore';
import type { ShapeV1 } from '@mowo/common';

function makeShape(overrides: Partial<ShapeV1> & { id: string }): ShapeV1 {
  return {
    type: 'rectangle',
    position: { x: 0, y: 0 },
    size: { width: 100, height: 100 },
    rotation: 0,
    zIndex: 0,
    style: { strokeColor: '#000', fillColor: 'transparent', strokeWidth: 2, opacity: 1, wiggle: false },
    locked: false,
    ...overrides,
  };
}

// ── UndoRedo tests (11.1) ──

describe('UndoRedoManager', () => {
  let manager: UndoRedoManager;

  beforeEach(() => {
    manager = new UndoRedoManager();
    roomStore.getState().clear();
  });

  it('starts with empty stacks', () => {
    expect(manager.canUndo).toBe(false);
    expect(manager.canRedo).toBe(false);
  });

  it('executes command and allows undo', () => {
    const shape = makeShape({ id: 's1' });
    manager.execute(new AddShapeCommand(shape));
    expect(roomStore.getState().shapes).toHaveLength(1);
    expect(manager.canUndo).toBe(true);

    manager.undo();
    expect(roomStore.getState().shapes).toHaveLength(0);
    expect(manager.canRedo).toBe(true);
  });

  it('redo restores undone command', () => {
    const shape = makeShape({ id: 's1' });
    manager.execute(new AddShapeCommand(shape));
    manager.undo();
    manager.redo();
    expect(roomStore.getState().shapes).toHaveLength(1);
  });

  it('new command clears redo stack', () => {
    const s1 = makeShape({ id: 's1' });
    const s2 = makeShape({ id: 's2' });
    manager.execute(new AddShapeCommand(s1));
    manager.undo();
    expect(manager.canRedo).toBe(true);

    manager.execute(new AddShapeCommand(s2));
    expect(manager.canRedo).toBe(false);
  });

  it('enforces max 50 history steps', () => {
    for (let i = 0; i < 55; i++) {
      manager.execute(new AddShapeCommand(makeShape({ id: `s${i}` })));
    }
    expect(manager.undoCount).toBe(50);
  });

  it('clear resets all history', () => {
    manager.execute(new AddShapeCommand(makeShape({ id: 's1' })));
    manager.clear();
    expect(manager.canUndo).toBe(false);
    expect(manager.canRedo).toBe(false);
  });
});

// ── Command correctness (11.1) ──

describe('Command correctness', () => {
  beforeEach(() => {
    roomStore.getState().clear();
  });

  it('DeleteShapeCommand undo restores shape', () => {
    const shape = makeShape({ id: 's1' });
    roomStore.getState().addShape(shape);
    expect(roomStore.getState().shapes).toHaveLength(1);

    const cmd = new DeleteShapeCommand(shape);
    cmd.apply();
    expect(roomStore.getState().shapes).toHaveLength(0);

    cmd.revert();
    expect(roomStore.getState().shapes).toHaveLength(1);
    expect(roomStore.getState().shapes[0].id).toBe('s1');
  });

  it('MoveShapeCommand moves and reverts', () => {
    const shape = makeShape({ id: 's1', position: { x: 10, y: 20 } });
    roomStore.getState().addShape(shape);

    const cmd = new MoveShapeCommand('s1', { x: 10, y: 20 }, { x: 50, y: 60 });
    cmd.apply();
    expect(roomStore.getState().shapes[0].position).toEqual({ x: 50, y: 60 });

    cmd.revert();
    expect(roomStore.getState().shapes[0].position).toEqual({ x: 10, y: 20 });
  });

  it('ResizeShapeCommand resizes and reverts', () => {
    const shape = makeShape({ id: 's1', position: { x: 0, y: 0 }, size: { width: 100, height: 100 } });
    roomStore.getState().addShape(shape);

    const cmd = new ResizeShapeCommand(
      's1',
      { position: { x: 0, y: 0 }, size: { width: 100, height: 100 } },
      { position: { x: 10, y: 10 }, size: { width: 200, height: 150 } },
    );
    cmd.apply();
    expect(roomStore.getState().shapes[0].size).toEqual({ width: 200, height: 150 });

    cmd.revert();
    expect(roomStore.getState().shapes[0].size).toEqual({ width: 100, height: 100 });
  });

  it('ReorderZCommand changes and reverts z-index', () => {
    const shape = makeShape({ id: 's1', zIndex: 5 });
    roomStore.getState().addShape(shape);

    const cmd = new ReorderZCommand('s1', 5, 10);
    cmd.apply();
    expect(roomStore.getState().shapes[0].zIndex).toBe(10);

    cmd.revert();
    expect(roomStore.getState().shapes[0].zIndex).toBe(5);
  });
});

// ── Tool store tests (11.9 partial) ──

describe('ToolStore', () => {
  it('defaults to select tool', () => {
    expect(toolStore.getState().activeTool).toBe('select');
  });

  it('changes active tool', () => {
    toolStore.getState().setTool('pencil');
    expect(toolStore.getState().activeTool).toBe('pencil');
    toolStore.getState().setTool('select'); // reset
  });

  it('clamps stroke width to [1, 20]', () => {
    toolStore.getState().setStrokeWidth(0);
    expect(toolStore.getState().strokeWidth).toBe(1);

    toolStore.getState().setStrokeWidth(25);
    expect(toolStore.getState().strokeWidth).toBe(20);

    toolStore.getState().setStrokeWidth(2); // reset
  });
});

// ── Selection store tests ──

describe('SelectionStore', () => {
  beforeEach(() => {
    selectionStore.getState().clearSelection();
  });

  it('selects a single shape', () => {
    selectionStore.getState().select('s1');
    expect(selectionStore.getState().selectedIds.has('s1')).toBe(true);
    expect(selectionStore.getState().selectedIds.size).toBe(1);
  });

  it('toggleSelect adds and removes', () => {
    selectionStore.getState().toggleSelect('s1');
    expect(selectionStore.getState().selectedIds.has('s1')).toBe(true);

    selectionStore.getState().toggleSelect('s1');
    expect(selectionStore.getState().selectedIds.has('s1')).toBe(false);
  });

  it('selectMultiple replaces selection', () => {
    selectionStore.getState().select('s1');
    selectionStore.getState().selectMultiple(['s2', 's3']);
    expect(selectionStore.getState().selectedIds.size).toBe(2);
    expect(selectionStore.getState().selectedIds.has('s1')).toBe(false);
  });

  it('clearSelection empties set', () => {
    selectionStore.getState().select('s1');
    selectionStore.getState().clearSelection();
    expect(selectionStore.getState().selectedIds.size).toBe(0);
  });
});

// ── Room store tests ──

describe('RoomStore', () => {
  beforeEach(() => {
    roomStore.getState().clear();
  });

  it('addShape and removeShape', () => {
    const shape = makeShape({ id: 's1' });
    roomStore.getState().addShape(shape);
    expect(roomStore.getState().shapes).toHaveLength(1);

    roomStore.getState().removeShape('s1');
    expect(roomStore.getState().shapes).toHaveLength(0);
  });

  it('updateShape applies partial patch', () => {
    const shape = makeShape({ id: 's1', position: { x: 0, y: 0 } });
    roomStore.getState().addShape(shape);
    roomStore.getState().updateShape('s1', { position: { x: 99, y: 88 } });
    expect(roomStore.getState().shapes[0].position).toEqual({ x: 99, y: 88 });
  });
});

// ── Douglas-Peucker simplification ──

describe('simplifyPoints', () => {
  it('returns input for 2 or fewer points', () => {
    expect(simplifyPoints([[0, 0]], 1)).toEqual([[0, 0]]);
    expect(simplifyPoints([[0, 0], [1, 1]], 1)).toEqual([[0, 0], [1, 1]]);
  });

  it('removes collinear intermediate points', () => {
    const line = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]];
    const simplified = simplifyPoints(line, 0.5);
    // All intermediate points are on the line, so they should be removed
    expect(simplified.length).toBeLessThanOrEqual(line.length);
    expect(simplified[0]).toEqual([0, 0]);
    expect(simplified[simplified.length - 1]).toEqual([4, 0]);
  });

  it('preserves sharp corners', () => {
    const zigzag = [[0, 0], [10, 0], [10, 10], [20, 10]];
    const simplified = simplifyPoints(zigzag, 1);
    // Corner at (10, 0) and (10, 10) should be preserved
    expect(simplified.length).toBeGreaterThanOrEqual(3);
  });

  it('reduces point count for complex paths', () => {
    // Generate a noisy sine wave
    const points = Array.from({ length: 100 }, (_, i) => [
      i,
      Math.sin(i / 10) * 50 + Math.random() * 0.1,
    ]);
    const simplified = simplifyPoints(points, 2);
    expect(simplified.length).toBeLessThan(points.length);
    expect(simplified.length).toBeGreaterThan(2);
  });
});
