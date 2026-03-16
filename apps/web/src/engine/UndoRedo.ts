import type { ShapeV1, BehaviorV1, PortalV1 } from '@mowo/common';
import { roomStore } from '../store/roomStore';

const MAX_HISTORY = 50;

// ── Command types ──

export type CommandType =
  | 'AddShape'
  | 'DeleteShape'
  | 'MoveShape'
  | 'ResizeShape'
  | 'ChangeStyle'
  | 'UpdateShape'
  | 'AddBehavior'
  | 'DeleteBehavior'
  | 'ReorderZ';

export interface Command {
  type: CommandType;
  apply(): void;
  revert(): void;
}

// ── Concrete commands ──

export class AddShapeCommand implements Command {
  readonly type = 'AddShape';
  constructor(private shape: ShapeV1) {}
  apply() { roomStore.getState().addShape(this.shape); }
  revert() { roomStore.getState().removeShape(this.shape.id); }
}

export class DeleteShapeCommand implements Command {
  readonly type = 'DeleteShape';
  private shape: ShapeV1;
  private associatedBehaviors: BehaviorV1[] = [];
  private associatedPortals: PortalV1[] = [];
  constructor(shape: ShapeV1) {
    this.shape = { ...shape };
    // Capture associated behaviors and portals before deletion
    const state = roomStore.getState();
    this.associatedBehaviors = state.behaviors.filter(
      (b) => b.shapeId === shape.id ||
        (b.action.type === 'toggleVisibility' && (b.action.params as Record<string, unknown>).targetShapeId === shape.id),
    );
    this.associatedPortals = state.portals.filter((p) => p.shapeId === shape.id);
  }
  apply() { roomStore.getState().removeShape(this.shape.id); }
  revert() {
    const state = roomStore.getState();
    state.addShape(this.shape);
    // Restore associated behaviors and portals
    for (const b of this.associatedBehaviors) state.addBehavior(b);
    state.setRoom({ portals: [...state.portals, ...this.associatedPortals] });
  }
}

export class MoveShapeCommand implements Command {
  readonly type = 'MoveShape';
  constructor(
    private shapeId: string,
    private fromPos: { x: number; y: number },
    private toPos: { x: number; y: number },
  ) {}
  apply() { roomStore.getState().updateShape(this.shapeId, { position: this.toPos }); }
  revert() { roomStore.getState().updateShape(this.shapeId, { position: this.fromPos }); }
}

export class BatchCommand implements Command {
  readonly type = 'MoveShape';

  constructor(private commands: Command[]) {}

  apply() {
    for (const command of this.commands) {
      command.apply();
    }
  }

  revert() {
    for (let index = this.commands.length - 1; index >= 0; index -= 1) {
      this.commands[index].revert();
    }
  }
}

export class ResizeShapeCommand implements Command {
  readonly type = 'ResizeShape';
  constructor(
    private shapeId: string,
    private fromRect: { position: { x: number; y: number }; size: { width: number; height: number } },
    private toRect: { position: { x: number; y: number }; size: { width: number; height: number } },
  ) {}
  apply() { roomStore.getState().updateShape(this.shapeId, this.toRect); }
  revert() { roomStore.getState().updateShape(this.shapeId, this.fromRect); }
}

export class ChangeStyleCommand implements Command {
  readonly type = 'ChangeStyle';
  constructor(
    private shapeId: string,
    private fromStyle: ShapeV1['style'],
    private toStyle: ShapeV1['style'],
  ) {}
  apply() { roomStore.getState().updateShape(this.shapeId, { style: this.toStyle }); }
  revert() { roomStore.getState().updateShape(this.shapeId, { style: this.fromStyle }); }
}

export class UpdateShapeCommand implements Command {
  readonly type = 'UpdateShape';
  constructor(
    private shapeId: string,
    private fromPatch: Partial<ShapeV1>,
    private toPatch: Partial<ShapeV1>,
  ) {}
  apply() { roomStore.getState().updateShape(this.shapeId, this.toPatch); }
  revert() { roomStore.getState().updateShape(this.shapeId, this.fromPatch); }
}

export class AddBehaviorCommand implements Command {
  readonly type = 'AddBehavior';
  constructor(private behavior: BehaviorV1) {}
  apply() { roomStore.getState().addBehavior(this.behavior); }
  revert() { roomStore.getState().removeBehavior(this.behavior.id); }
}

export class DeleteBehaviorCommand implements Command {
  readonly type = 'DeleteBehavior';
  private behavior: BehaviorV1;
  constructor(behavior: BehaviorV1) { this.behavior = { ...behavior }; }
  apply() { roomStore.getState().removeBehavior(this.behavior.id); }
  revert() { roomStore.getState().addBehavior(this.behavior); }
}

export class ReorderZCommand implements Command {
  readonly type = 'ReorderZ';
  constructor(
    private shapeId: string,
    private fromZ: number,
    private toZ: number,
  ) {}
  apply() { roomStore.getState().updateShape(this.shapeId, { zIndex: this.toZ }); }
  revert() { roomStore.getState().updateShape(this.shapeId, { zIndex: this.fromZ }); }
}

// ── History manager ──

export class UndoRedoManager {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];

  get canUndo(): boolean { return this.undoStack.length > 0; }
  get canRedo(): boolean { return this.redoStack.length > 0; }
  get undoCount(): number { return this.undoStack.length; }
  get redoCount(): number { return this.redoStack.length; }

  /** Execute a command and push it onto the undo stack */
  execute(cmd: Command): void {
    cmd.apply();
    this.undoStack.push(cmd);
    this.redoStack.length = 0; // clear redo on new action

    // Enforce max history
    if (this.undoStack.length > MAX_HISTORY) {
      this.undoStack.shift();
    }
  }

  /** Undo the last command */
  undo(): void {
    const cmd = this.undoStack.pop();
    if (!cmd) return;
    cmd.revert();
    this.redoStack.push(cmd);
  }

  /** Redo the last undone command */
  redo(): void {
    const cmd = this.redoStack.pop();
    if (!cmd) return;
    cmd.apply();
    this.undoStack.push(cmd);
  }

  /** Clear all history */
  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
  }
}

/** Singleton undo/redo manager */
export const undoRedo = new UndoRedoManager();
