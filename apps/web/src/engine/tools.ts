import type { ShapeV1 } from '@mowo/common';
import type { CanvasEngine } from '../engine/CanvasEngine';
import { toolStore } from '../store/toolStore';
import { selectionStore } from '../store/selectionStore';
import { roomStore } from '../store/roomStore';
import {
  undoRedo,
  AddShapeCommand,
  DeleteShapeCommand,
  MoveShapeCommand,
  ResizeShapeCommand,
  ReorderZCommand,
} from '../engine/UndoRedo';
import { simplifyPoints } from './simplify';

let idCounter = 0;
function newId(): string {
  return `shape_${Date.now()}_${idCounter++}`;
}

/** Create a default shape style from current tool settings */
function currentStyle(): ShapeV1['style'] {
  const { strokeColor, fillColor, strokeWidth, wiggleEnabled } = toolStore.getState();
  return { strokeColor, fillColor, strokeWidth, opacity: 1, wiggle: wiggleEnabled };
}

function nextZIndex(): number {
  const shapes = roomStore.getState().shapes;
  return shapes.length === 0 ? 0 : Math.max(...shapes.map((s) => s.zIndex)) + 1;
}

// ── Tool handler interface ──

export interface ToolHandler {
  onPointerDown(e: PointerEvent, engine: CanvasEngine): void;
  onPointerMove(e: PointerEvent, engine: CanvasEngine): void;
  onPointerUp(e: PointerEvent, engine: CanvasEngine): void;
}

// ── Pencil Tool (11.2) ──

export class PencilTool implements ToolHandler {
  private points: number[][] = [];
  private drawing = false;

  onPointerDown(e: PointerEvent, engine: CanvasEngine): void {
    this.drawing = true;
    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    this.points = [[world.x, world.y]];
  }

  onPointerMove(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    this.points.push([world.x, world.y]);
  }

  onPointerUp(_e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    this.drawing = false;

    if (this.points.length < 2) return;

    // Douglas-Peucker simplification
    const simplified = simplifyPoints(this.points, 1.5);
    const bounds = getBounds(simplified);

    const shape: ShapeV1 = {
      id: newId(),
      type: 'freehand',
      points: simplified,
      position: { x: bounds.minX, y: bounds.minY },
      size: { width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY },
      rotation: 0,
      zIndex: nextZIndex(),
      style: currentStyle(),
      locked: false,
    };

    undoRedo.execute(new AddShapeCommand(shape));
    engine.loadShapes(roomStore.getState().shapes);
  }
}

// ── Rectangle Tool (11.3) ──

export class RectangleTool implements ToolHandler {
  private startX = 0;
  private startY = 0;
  private drawing = false;

  onPointerDown(e: PointerEvent, engine: CanvasEngine): void {
    this.drawing = true;
    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    this.startX = world.x;
    this.startY = world.y;
  }

  onPointerMove(_e: PointerEvent, _engine: CanvasEngine): void {
    // Preview could be drawn here; deferred to avoid complexity
  }

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    this.drawing = false;

    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    const x = Math.min(this.startX, world.x);
    const y = Math.min(this.startY, world.y);
    const w = Math.abs(world.x - this.startX);
    const h = Math.abs(world.y - this.startY);

    if (w < 2 && h < 2) return;

    const shape: ShapeV1 = {
      id: newId(),
      type: 'rectangle',
      position: { x, y },
      size: { width: w, height: h },
      rotation: 0,
      zIndex: nextZIndex(),
      style: currentStyle(),
      locked: false,
    };

    undoRedo.execute(new AddShapeCommand(shape));
    engine.loadShapes(roomStore.getState().shapes);
  }
}

// ── Ellipse Tool (11.4) ──

export class EllipseTool implements ToolHandler {
  private startX = 0;
  private startY = 0;
  private drawing = false;

  onPointerDown(e: PointerEvent, engine: CanvasEngine): void {
    this.drawing = true;
    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    this.startX = world.x;
    this.startY = world.y;
  }

  onPointerMove(_e: PointerEvent, _engine: CanvasEngine): void {}

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    this.drawing = false;

    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    const x = Math.min(this.startX, world.x);
    const y = Math.min(this.startY, world.y);
    const w = Math.abs(world.x - this.startX);
    const h = Math.abs(world.y - this.startY);

    if (w < 2 && h < 2) return;

    const shape: ShapeV1 = {
      id: newId(),
      type: 'ellipse',
      position: { x, y },
      size: { width: w, height: h },
      rotation: 0,
      zIndex: nextZIndex(),
      style: currentStyle(),
      locked: false,
    };

    undoRedo.execute(new AddShapeCommand(shape));
    engine.loadShapes(roomStore.getState().shapes);
  }
}

// ── Text Tool (11.5) ──

export class TextTool implements ToolHandler {
  onPointerDown(_e: PointerEvent, _engine: CanvasEngine): void {}
  onPointerMove(_e: PointerEvent, _engine: CanvasEngine): void {}

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);

    const shape: ShapeV1 = {
      id: newId(),
      type: 'text',
      position: { x: world.x, y: world.y },
      size: { width: 200, height: 40 },
      rotation: 0,
      zIndex: nextZIndex(),
      style: currentStyle(),
      locked: false,
      content: '',
    };

    undoRedo.execute(new AddShapeCommand(shape));
    engine.loadShapes(roomStore.getState().shapes);
    selectionStore.getState().select(shape.id);
    // Inline editing overlay is handled by the React component layer
  }
}

// ── Eraser Tool (11.6) ──

export class EraserTool implements ToolHandler {
  onPointerDown(_e: PointerEvent, _engine: CanvasEngine): void {}
  onPointerMove(_e: PointerEvent, _engine: CanvasEngine): void {}

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    const hit = engine.hitTestAt(e.offsetX, e.offsetY);
    if (!hit) return;

    undoRedo.execute(new DeleteShapeCommand(hit));
    engine.loadShapes(roomStore.getState().shapes);
    selectionStore.getState().clearSelection();
  }
}

// ── Select Tool (11.7) ──

export class SelectTool implements ToolHandler {
  private dragStart: { x: number; y: number } | null = null;
  private dragShapeId: string | null = null;
  private dragOrigPos: { x: number; y: number } | null = null;

  onPointerDown(e: PointerEvent, engine: CanvasEngine): void {
    const hit = engine.hitTestAt(e.offsetX, e.offsetY);
    const selection = selectionStore.getState();

    if (!hit) {
      selection.clearSelection();
      return;
    }

    if (e.shiftKey) {
      selection.toggleSelect(hit.id);
    } else if (!selection.selectedIds.has(hit.id)) {
      selection.select(hit.id);
    }

    // Start drag
    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    this.dragStart = { x: world.x, y: world.y };
    this.dragShapeId = hit.id;
    this.dragOrigPos = { ...hit.position };
    selection.setDragging(true);
  }

  onPointerMove(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.dragStart || !this.dragShapeId || !this.dragOrigPos) return;

    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    const dx = world.x - this.dragStart.x;
    const dy = world.y - this.dragStart.y;

    roomStore.getState().updateShape(this.dragShapeId, {
      position: { x: this.dragOrigPos.x + dx, y: this.dragOrigPos.y + dy },
    });
    engine.invalidateStatic();
  }

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.dragStart || !this.dragShapeId || !this.dragOrigPos) {
      selectionStore.getState().setDragging(false);
      return;
    }

    const world = engine.camera.screenToWorld(e.offsetX, e.offsetY);
    const dx = world.x - this.dragStart.x;
    const dy = world.y - this.dragStart.y;

    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      // Record move as undoable (revert live preview, then execute command)
      roomStore.getState().updateShape(this.dragShapeId, { position: this.dragOrigPos });
      undoRedo.execute(new MoveShapeCommand(
        this.dragShapeId,
        this.dragOrigPos,
        { x: this.dragOrigPos.x + dx, y: this.dragOrigPos.y + dy },
      ));
    }

    engine.loadShapes(roomStore.getState().shapes);
    selectionStore.getState().setDragging(false);
    this.dragStart = null;
    this.dragShapeId = null;
    this.dragOrigPos = null;
  }
}

// ── Tool registry ──

const tools: Record<string, ToolHandler> = {
  pencil: new PencilTool(),
  rectangle: new RectangleTool(),
  ellipse: new EllipseTool(),
  text: new TextTool(),
  eraser: new EraserTool(),
  select: new SelectTool(),
};

export function getToolHandler(name: string): ToolHandler | undefined {
  return tools[name];
}

// ── Utility ──

function getBounds(points: number[][]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}
