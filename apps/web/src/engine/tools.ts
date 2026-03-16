import type { ShapeV1 } from '@mowo/common';
import type { CanvasEngine } from '../engine/CanvasEngine';
import { toolStore } from '../store/toolStore';
import { selectionStore } from '../store/selectionStore';
import { roomStore } from '../store/roomStore';
import {
  undoRedo,
  AddShapeCommand,
  BatchCommand,
  DeleteShapeCommand,
  MoveShapeCommand,
  UpdateShapeCommand,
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
    const world = getWorldPointFromEvent(engine, e);
    this.points = [[world.x, world.y]];
    this.syncPreview(engine);
  }

  onPointerMove(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    const world = getWorldPointFromEvent(engine, e);
    this.points.push([world.x, world.y]);
    this.syncPreview(engine);
  }

  onPointerUp(_e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    this.drawing = false;
    engine.setPreviewShape(null);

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

  private syncPreview(engine: CanvasEngine): void {
    if (this.points.length === 0) {
      engine.setPreviewShape(null);
      return;
    }

    const bounds = getBounds(this.points);
    engine.setPreviewShape({
      id: '__preview_freehand__',
      type: 'freehand',
      points: [...this.points],
      position: { x: bounds.minX, y: bounds.minY },
      size: { width: bounds.maxX - bounds.minX, height: bounds.maxY - bounds.minY },
      rotation: 0,
      zIndex: nextZIndex(),
      style: {
        ...currentStyle(),
        opacity: 0.85,
      },
      locked: true,
    });
  }
}

// ── Rectangle Tool (11.3) ──

export class RectangleTool implements ToolHandler {
  private startX = 0;
  private startY = 0;
  private drawing = false;

  onPointerDown(e: PointerEvent, engine: CanvasEngine): void {
    this.drawing = true;
    const world = getWorldPointFromEvent(engine, e);
    this.startX = world.x;
    this.startY = world.y;
  }

  onPointerMove(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    const draft = createBoxShapeDraft('rectangle', this.startX, this.startY, getWorldPointFromEvent(engine, e));
    engine.setPreviewShape(
      draft
        ? {
            ...draft,
            id: '__preview_rectangle__',
            zIndex: nextZIndex(),
            style: {
              ...currentStyle(),
              opacity: 0.7,
            },
            locked: true,
          }
        : null,
    );
  }

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    this.drawing = false;
    engine.setPreviewShape(null);

    const draft = createBoxShapeDraft('rectangle', this.startX, this.startY, getWorldPointFromEvent(engine, e));
    if (!draft) return;

    const shape: ShapeV1 = {
      ...draft,
      id: newId(),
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
    const world = getWorldPointFromEvent(engine, e);
    this.startX = world.x;
    this.startY = world.y;
  }

  onPointerMove(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    const draft = createBoxShapeDraft('ellipse', this.startX, this.startY, getWorldPointFromEvent(engine, e));
    engine.setPreviewShape(
      draft
        ? {
            ...draft,
            id: '__preview_ellipse__',
            zIndex: nextZIndex(),
            style: {
              ...currentStyle(),
              opacity: 0.7,
            },
            locked: true,
          }
        : null,
    );
  }

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.drawing) return;
    this.drawing = false;
    engine.setPreviewShape(null);

    const draft = createBoxShapeDraft('ellipse', this.startX, this.startY, getWorldPointFromEvent(engine, e));
    if (!draft) return;

    const shape: ShapeV1 = {
      ...draft,
      id: newId(),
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
    const world = getWorldPointFromEvent(engine, e);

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
  private erasing = false;
  private erasedIds = new Set<string>();

  onPointerDown(e: PointerEvent, engine: CanvasEngine): void {
    this.erasing = true;
    this.erasedIds.clear();
    this.eraseAt(e, engine);
  }

  onPointerMove(e: PointerEvent, engine: CanvasEngine): void {
    if (!this.erasing) return;
    this.eraseAt(e, engine);
  }

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    if (this.erasing) {
      this.eraseAt(e, engine);
    }
    this.erasing = false;
    this.erasedIds.clear();
  }

  private eraseAt(e: PointerEvent, engine: CanvasEngine): void {
    const { eraserMode, strokeWidth } = toolStore.getState();
    const hits = eraserMode === 'brush'
      ? getBrushHits(engine, e.clientX, e.clientY, strokeWidth * 1.5)
      : (() => {
          const hit = engine.hitTestClient(e.clientX, e.clientY);
          return hit ? [hit] : [];
        })();

    if (hits.length === 0) return;

    let shouldClearSelection = false;
    for (const hit of hits) {
      if (this.erasedIds.has(hit.id)) continue;
      this.erasedIds.add(hit.id);
      undoRedo.execute(new DeleteShapeCommand(hit));
      shouldClearSelection = shouldClearSelection || selectionStore.getState().selectedIds.has(hit.id);
    }

    engine.loadShapes(roomStore.getState().shapes);

    if (shouldClearSelection) {
      selectionStore.getState().clearSelection();
    }
  }
}

// ── Select Tool (11.7) ──

export class SelectTool implements ToolHandler {
  private dragStart: { x: number; y: number } | null = null;
  private dragShapeIds: string[] = [];
  private dragOrigPositions = new Map<string, { x: number; y: number }>();
  private marqueeStart: { x: number; y: number } | null = null;
  private shiftSelecting = false;

  onPointerDown(e: PointerEvent, engine: CanvasEngine): void {
    const hit = engine.hitTestClient(e.clientX, e.clientY);
    const selection = selectionStore.getState();
    this.shiftSelecting = e.shiftKey;

    if (!hit) {
      this.dragStart = null;
      this.dragShapeIds = [];
      this.dragOrigPositions.clear();
      selection.setDragging(false);
      this.marqueeStart = getWorldPointFromEvent(engine, e);
      if (!e.shiftKey) {
        selection.clearSelection();
      }
      engine.setSelectionMarquee({
        x: this.marqueeStart.x,
        y: this.marqueeStart.y,
        width: 0,
        height: 0,
      });
      return;
    }

    this.marqueeStart = null;
    engine.setSelectionMarquee(null);

    const linkedIds = getLinkedShapeIds(hit.id);

    if (e.shiftKey) {
      for (const id of linkedIds) {
        selection.toggleSelect(id);
      }
    } else if (!linkedIds.every((id) => selection.selectedIds.has(id))) {
      selection.selectMultiple(linkedIds);
    }

    // Start drag
    const world = getWorldPointFromEvent(engine, e);
    const selectedIds = selectionStore.getState().selectedIds;
    const dragShapeIds = linkedIds.every((id) => selectedIds.has(id))
      ? Array.from(selectedIds)
      : linkedIds;

    this.dragStart = { x: world.x, y: world.y };
    this.dragShapeIds = dragShapeIds;
    this.dragOrigPositions = new Map(
      roomStore
        .getState()
        .shapes
        .filter((shape) => dragShapeIds.includes(shape.id))
        .map((shape) => [shape.id, { ...shape.position }]),
    );
    selection.setDragging(true);
  }

  onPointerMove(e: PointerEvent, engine: CanvasEngine): void {
    if (this.marqueeStart) {
      const rect = createWorldRect(this.marqueeStart, getWorldPointFromEvent(engine, e));
      engine.setSelectionMarquee(rect);
      return;
    }

    if (!this.dragStart || this.dragShapeIds.length === 0 || this.dragOrigPositions.size === 0) return;

    const world = getWorldPointFromEvent(engine, e);
    const dx = world.x - this.dragStart.x;
    const dy = world.y - this.dragStart.y;

    for (const shapeId of this.dragShapeIds) {
      const origin = this.dragOrigPositions.get(shapeId);
      if (!origin) continue;
      roomStore.getState().updateShape(shapeId, {
        position: { x: origin.x + dx, y: origin.y + dy },
      });
    }
    engine.invalidateStatic();
  }

  onPointerUp(e: PointerEvent, engine: CanvasEngine): void {
    if (this.marqueeStart) {
      const rect = createWorldRect(this.marqueeStart, getWorldPointFromEvent(engine, e));
      const hits = engine
        .queryRect(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height)
        .flatMap((shape) => getLinkedShapeIds(shape.id));
      const uniqueHits = Array.from(new Set(hits));

      if (this.shiftSelecting) {
        const next = new Set(selectionStore.getState().selectedIds);
        for (const id of uniqueHits) next.add(id);
        selectionStore.getState().selectMultiple(Array.from(next));
      } else {
        selectionStore.getState().selectMultiple(uniqueHits);
      }

      engine.setSelectionMarquee(null);
      this.marqueeStart = null;
      this.shiftSelecting = false;
      return;
    }

    if (!this.dragStart || this.dragShapeIds.length === 0 || this.dragOrigPositions.size === 0) {
      selectionStore.getState().setDragging(false);
      return;
    }

    const world = getWorldPointFromEvent(engine, e);
    const dx = world.x - this.dragStart.x;
    const dy = world.y - this.dragStart.y;

    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      const commands: MoveShapeCommand[] = [];

      for (const shapeId of this.dragShapeIds) {
        const origin = this.dragOrigPositions.get(shapeId);
        if (!origin) continue;

        roomStore.getState().updateShape(shapeId, { position: origin });
        commands.push(
          new MoveShapeCommand(shapeId, origin, {
            x: origin.x + dx,
            y: origin.y + dy,
          }),
        );
      }

      if (commands.length === 1) {
        undoRedo.execute(commands[0]);
      } else if (commands.length > 1) {
        undoRedo.execute(new BatchCommand(commands));
      }
    }

    engine.loadShapes(roomStore.getState().shapes);
    selectionStore.getState().setDragging(false);
    this.dragStart = null;
    this.dragShapeIds = [];
    this.dragOrigPositions.clear();
    this.shiftSelecting = false;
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

function getWorldPointFromEvent(
  engine: CanvasEngine,
  event: Pick<PointerEvent, 'clientX' | 'clientY'>,
): { x: number; y: number } {
  return engine.getWorldPoint(event.clientX, event.clientY);
}

function createBoxShapeDraft(
  type: 'rectangle' | 'ellipse',
  startX: number,
  startY: number,
  end: { x: number; y: number },
): Omit<ShapeV1, 'id' | 'zIndex' | 'style' | 'locked'> | null {
  const x = Math.min(startX, end.x);
  const y = Math.min(startY, end.y);
  const width = Math.abs(end.x - startX);
  const height = Math.abs(end.y - startY);

  if (width < 2 && height < 2) {
    return null;
  }

  return {
    type,
    position: { x, y },
    size: { width, height },
    rotation: 0,
  };
}

function createWorldRect(
  start: { x: number; y: number },
  end: { x: number; y: number },
): { x: number; y: number; width: number; height: number } {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

function getBrushHits(
  engine: CanvasEngine,
  clientX: number,
  clientY: number,
  radiusInScreenPx: number,
): ShapeV1[] {
  const center = engine.getWorldPoint(clientX, clientY);
  const worldRadius = radiusInScreenPx / engine.camera.zoom;
  const hits = engine.queryRect(
    center.x - worldRadius,
    center.y - worldRadius,
    center.x + worldRadius,
    center.y + worldRadius,
  );

  return hits.filter((shape) => {
    if (shape.type === 'freehand' && shape.points?.length) {
      return shape.points.some(([x, y]) => {
        const dx = x - center.x;
        const dy = y - center.y;
        return dx * dx + dy * dy <= worldRadius * worldRadius;
      });
    }

    const nearestX = Math.max(shape.position.x, Math.min(center.x, shape.position.x + shape.size.width));
    const nearestY = Math.max(shape.position.y, Math.min(center.y, shape.position.y + shape.size.height));
    const dx = nearestX - center.x;
    const dy = nearestY - center.y;
    return dx * dx + dy * dy <= worldRadius * worldRadius;
  });
}

function getLinkedShapeIds(shapeId: string): string[] {
  const shape = roomStore.getState().shapes.find((item) => item.id === shapeId);
  const groupId = typeof shape?.meta?.groupId === 'string' ? shape.meta.groupId : null;
  if (!groupId) {
    return shape ? [shape.id] : [];
  }

  return roomStore
    .getState()
    .shapes
    .filter((item) => item.meta?.groupId === groupId)
    .map((item) => item.id);
}

export function mergeSelectedShapes(): void {
  const selectedIds = Array.from(selectionStore.getState().selectedIds);
  if (selectedIds.length < 2) return;

  const groupId = `group_${Date.now()}`;
  const commands = roomStore
    .getState()
    .shapes
    .filter((shape) => selectedIds.includes(shape.id))
    .map((shape) => new UpdateShapeCommand(
      shape.id,
      { meta: shape.meta },
      {
        meta: {
          ...(shape.meta ?? {}),
          groupId,
        },
      },
    ));

  if (commands.length === 0) return;
  undoRedo.execute(commands.length === 1 ? commands[0] : new BatchCommand(commands));
  selectionStore.getState().selectMultiple(selectedIds);
}

export function clearCanvas(): void {
  const shapes = roomStore.getState().shapes;
  if (shapes.length === 0) return;

  const commands = shapes.map((shape) => new DeleteShapeCommand(shape));
  undoRedo.execute(commands.length === 1 ? commands[0] : new BatchCommand(commands));
  selectionStore.getState().clearSelection();
}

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
