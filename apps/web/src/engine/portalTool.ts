import type { ShapeV1, PortalV1 } from '@mowo/common';
import type { CanvasEngine } from '../engine/CanvasEngine';
import type { ToolHandler } from '../engine/tools';
import { roomStore } from '../store/roomStore';
import { undoRedo, AddShapeCommand } from '../engine/UndoRedo';
import { toolStore } from '../store/toolStore';

let portalIdCounter = 0;
let shapeIdCounter = 0;

/**
 * Portal creation tool: draw a rectangle shape, then prompt for target room.
 * Creates both a shape record and a portal record.
 */
export class PortalTool implements ToolHandler {
  private startX = 0;
  private startY = 0;
  private drawing = false;

  /** Callback to show target room input UI; set by React layer */
  onRequestTargetRoom: ((shapeId: string) => void) | null = null;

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

    if (w < 10 && h < 10) return;

    const shapes = roomStore.getState().shapes;
    const nextZ = shapes.length === 0 ? 0 : Math.max(...shapes.map((s) => s.zIndex)) + 1;

    const shapeId = `portal_shape_${Date.now()}_${shapeIdCounter++}`;
    const shape: ShapeV1 = {
      id: shapeId,
      type: 'rectangle',
      position: { x, y },
      size: { width: w, height: h },
      rotation: 0,
      zIndex: nextZ,
      style: {
        strokeColor: '#4A90D9',
        fillColor: 'rgba(74, 144, 217, 0.1)',
        strokeWidth: 2,
        opacity: 1,
        wiggle: false,
      },
      locked: false,
    };

    undoRedo.execute(new AddShapeCommand(shape));
    engine.loadShapes(roomStore.getState().shapes);

    // Prompt for target room (React layer handles the input UI)
    if (this.onRequestTargetRoom) {
      this.onRequestTargetRoom(shapeId);
    }
  }
}

/**
 * Complete portal creation by linking shape to target room.
 * Called after user provides the target room ID/handle.
 */
export function createPortalRecord(shapeId: string, targetRoomId: string, targetUserId: string): void {
  const portal: PortalV1 = {
    id: `portal_${Date.now()}_${portalIdCounter++}`,
    shapeId,
    targetRoomId,
    targetUserId,
    style: 'glow',
  };

  roomStore.getState().setRoom({
    portals: [...roomStore.getState().portals, portal],
  });
}

export const portalTool = new PortalTool();
