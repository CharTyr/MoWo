import type { ShapeV1 } from '@mowo/common';
import { Camera } from './Camera';
import { WiggleSystem } from './WiggleSystem';
import { HitTester } from './HitTester';
import { drawShape } from './ShapeRenderer';

/** Minimal store interface consumed by the engine (imperative, not React) */
export interface EngineState {
  shapes: ShapeV1[];
  selectedIds: Set<string>;
  visitorAvatars: Array<{
    userId: string;
    x: number;
    y: number;
    handle: string;
    bitmap: ImageBitmap | null;
  }>;
}

export interface CanvasEngineOptions {
  canvas: HTMLCanvasElement;
  getState: () => EngineState;
}

/**
 * CanvasEngine: non-React class that owns the rendering loop.
 *
 * Rendering pipeline (per frame):
 * 1. Atomic snapshot of store state at frame start
 * 2. Clear canvas
 * 3. Apply camera transform
 * 4. Draw static layer (OffscreenCanvas bitmap cache for non-wiggling shapes)
 * 5. Draw dynamic layer (wiggling shapes, viewport-culled)
 * 6. Draw UI layer (selection bounds, handles, visitor avatars)
 */
export class CanvasEngine {
  readonly camera = new Camera();
  readonly wiggle = new WiggleSystem();
  readonly hitTester = new HitTester();

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private getState: () => EngineState;

  // Double-buffered static layer
  private staticCanvas: OffscreenCanvas | null = null;
  private staticCtx: OffscreenCanvasRenderingContext2D | null = null;
  private staticDirty = true;

  private rafId = 0;
  private running = false;

  // Snapshot taken at frame start to prevent state tearing
  private frameShapes: ShapeV1[] = [];
  private frameSelectedIds = new Set<string>();
  private frameVisitors: EngineState['visitorAvatars'] = [];
  private previewShape: ShapeV1 | null = null;
  private selectionMarquee: { x: number; y: number; width: number; height: number } | null = null;

  constructor(options: CanvasEngineOptions) {
    this.canvas = options.canvas;
    this.ctx = options.canvas.getContext('2d')!;
    this.getState = options.getState;
  }

  /** Start the render loop */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.resize();
    this.loop();
  }

  /** Stop the render loop */
  stop(): void {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  /** Resize canvas to match CSS dimensions */
  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.camera.setViewportSize(rect.width, rect.height);

    // Recreate static canvas at new size
    this.staticCanvas = new OffscreenCanvas(this.canvas.width, this.canvas.height);
    this.staticCtx = this.staticCanvas.getContext('2d');
    this.staticDirty = true;
  }

  /** Mark static layer as needing re-render (call on shape add/remove/modify) */
  invalidateStatic(): void {
    this.staticDirty = true;
  }

  /** Load shapes into the engine (called on room load or snapshot change) */
  loadShapes(shapes: ShapeV1[]): void {
    this.wiggle.rebuildAll(shapes);
    this.hitTester.rebuild(shapes);
    this.staticDirty = true;
  }

  /** Hit test at screen coordinates */
  hitTestAt(screenX: number, screenY: number): ShapeV1 | null {
    const world = this.camera.screenToWorld(screenX, screenY);
    return this.hitTester.hitTest(world.x, world.y);
  }

  /** Convert viewport client coordinates to canvas-local screen coordinates */
  getCanvasPoint(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  /** Convert viewport client coordinates to world coordinates */
  getWorldPoint(clientX: number, clientY: number): { x: number; y: number } {
    const point = this.getCanvasPoint(clientX, clientY);
    return this.camera.screenToWorld(point.x, point.y);
  }

  /** Hit test using viewport client coordinates */
  hitTestClient(clientX: number, clientY: number): ShapeV1 | null {
    const point = this.getCanvasPoint(clientX, clientY);
    return this.hitTestAt(point.x, point.y);
  }

  queryRect(minX: number, minY: number, maxX: number, maxY: number): ShapeV1[] {
    return this.hitTester.queryRect(minX, minY, maxX, maxY);
  }

  setPreviewShape(shape: ShapeV1 | null): void {
    this.previewShape = shape;
  }

  setSelectionMarquee(rect: { x: number; y: number; width: number; height: number } | null): void {
    this.selectionMarquee = rect;
  }

  // ── Render loop ──

  private loop = (): void => {
    if (!this.running) return;

    // 1. Frame-start atomic snapshot (prevents state tearing)
    const state = this.getState();
    this.frameShapes = state.shapes;
    this.frameSelectedIds = state.selectedIds;
    this.frameVisitors = state.visitorAvatars;

    // 2. Advance wiggle animation
    this.wiggle.tick();

    // 3. Render
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private render(): void {
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;

    // Clear
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // ── Grid Background (Blueprint Grid) ──
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.camera.applyTransform(ctx);
    const visibleBounds = this.camera.getVisibleBounds();
    const minorSpacing = 20;
    const majorSpacing = 80;
    const startMinorX = Math.floor(visibleBounds.minX / minorSpacing) * minorSpacing;
    const startMinorY = Math.floor(visibleBounds.minY / minorSpacing) * minorSpacing;
    const startMajorX = Math.floor(visibleBounds.minX / majorSpacing) * majorSpacing;
    const startMajorY = Math.floor(visibleBounds.minY / majorSpacing) * majorSpacing;

    ctx.strokeStyle = '#2563EB0f';
    ctx.lineWidth = 1 / this.camera.zoom;
    for (let x = startMinorX; x <= visibleBounds.maxX; x += minorSpacing) {
      ctx.beginPath();
      ctx.moveTo(x, visibleBounds.minY);
      ctx.lineTo(x, visibleBounds.maxY);
      ctx.stroke();
    }
    for (let y = startMinorY; y <= visibleBounds.maxY; y += minorSpacing) {
      ctx.beginPath();
      ctx.moveTo(visibleBounds.minX, y);
      ctx.lineTo(visibleBounds.maxX, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#2563EB26';
    for (let x = startMajorX; x <= visibleBounds.maxX; x += majorSpacing) {
      ctx.beginPath();
      ctx.moveTo(x, visibleBounds.minY);
      ctx.lineTo(x, visibleBounds.maxY);
      ctx.stroke();
    }
    for (let y = startMajorY; y <= visibleBounds.maxY; y += majorSpacing) {
      ctx.beginPath();
      ctx.moveTo(visibleBounds.minX, y);
      ctx.lineTo(visibleBounds.maxX, y);
      ctx.stroke();
    }
    ctx.restore();

    // Separate shapes into static and dynamic
    const staticShapes: ShapeV1[] = [];
    const dynamicShapes: ShapeV1[] = [];

    for (const shape of this.frameShapes) {
      if (shape.style.wiggle && this.wiggle.hasFrames(shape.id)) {
        dynamicShapes.push(shape);
      } else {
        staticShapes.push(shape);
      }
    }

    // ── Static layer (OffscreenCanvas bitmap cache) ──
    if (this.staticDirty && this.staticCtx && this.staticCanvas) {
      this.staticCtx.setTransform(1, 0, 0, 1, 0, 0);
      this.staticCtx.clearRect(0, 0, this.staticCanvas.width, this.staticCanvas.height);
      this.staticCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.camera.applyTransform(this.staticCtx as unknown as CanvasRenderingContext2D);
      for (const shape of staticShapes) {
        drawShape(this.staticCtx as unknown as CanvasRenderingContext2D, shape);
      }
      this.staticDirty = false;
    }

    // Blit static layer
    if (this.staticCanvas) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.staticCanvas, 0, 0);
    }

    // ── Dynamic layer (wiggling shapes, viewport-culled) ──
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.camera.applyTransform(ctx);

    const bounds = this.camera.getVisibleBounds();
    for (const shape of dynamicShapes) {
      // Viewport culling: skip shapes entirely outside visible bounds
      if (!isShapeInBounds(shape, bounds)) continue;
      const frame = this.wiggle.getFrame(shape.id);
      drawShape(ctx, shape, frame);
    }

    if (this.previewShape && isShapeInBounds(this.previewShape, bounds)) {
      drawShape(ctx, this.previewShape);
    }

    // ── UI layer (selection, handles, visitor avatars) ──
    this.renderUILayer(ctx, dpr);
  }

  private renderUILayer(ctx: CanvasRenderingContext2D, dpr: number): void {
    // Selection bounds
    for (const shape of this.frameShapes) {
      if (!this.frameSelectedIds.has(shape.id)) continue;

      const { x, y } = shape.position;
      const { width, height } = shape.size;

      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2 / this.camera.zoom;
      ctx.setLineDash([6 / this.camera.zoom, 4 / this.camera.zoom]); // more sketchy dash
      
      // Draw wobbly selection rect by using multiple lines or just the dash
      ctx.strokeRect(x - 2, y - 2, width + 4, height + 4);
      ctx.setLineDash([]);

      // Resize handles (4 corners) - sketchy style
      const handleSize = 8 / this.camera.zoom;
      ctx.fillStyle = '#F5F0E8';
      ctx.strokeStyle = '#1C1917';
      ctx.lineWidth = 1.5 / this.camera.zoom;
      for (const [hx, hy] of [
        [x - 2, y - 2],
        [x + width + 2, y - 2],
        [x - 2, y + height + 2],
        [x + width + 2, y + height + 2],
      ]) {
        // Slightly wobbly handle position/rotation can be added here
        ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
        ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
      }
      ctx.restore();
    }

    if (this.selectionMarquee) {
      ctx.save();
      ctx.fillStyle = '#2563EB14';
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1.5 / this.camera.zoom;
      ctx.setLineDash([8 / this.camera.zoom, 6 / this.camera.zoom]);
      ctx.fillRect(
        this.selectionMarquee.x,
        this.selectionMarquee.y,
        this.selectionMarquee.width,
        this.selectionMarquee.height,
      );
      ctx.strokeRect(
        this.selectionMarquee.x,
        this.selectionMarquee.y,
        this.selectionMarquee.width,
        this.selectionMarquee.height,
      );
      ctx.restore();
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Visitor avatars are drawn in screen space so they stay aligned with remote cursors.
    for (const visitor of this.frameVisitors) {
      const screen = this.camera.worldToScreen(visitor.x, visitor.y);
      const avatarX = screen.x;
      const avatarY = screen.y;

      ctx.save();
      if (visitor.bitmap) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(avatarX, avatarY, 13, 0, Math.PI * 2);
        ctx.strokeStyle = '#1C1917'; // --text-primary
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.clip();
        ctx.drawImage(visitor.bitmap, avatarX - 12, avatarY - 12, 24, 24);
        ctx.restore();
      } else {
        ctx.fillStyle = '#57534E'; // --text-secondary
        ctx.beginPath();
        ctx.arc(avatarX, avatarY, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1C1917'; // --text-primary
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#F5F0E8'; // --surface-primary
        ctx.font = 'bold 12px "DM Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(visitor.handle[0]?.toUpperCase() ?? '?', avatarX, avatarY);
      }

      ctx.fillStyle = '#1C1917'; // --text-primary
      ctx.font = '13px "DM Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const labelText = visitor.handle;
      const labelWidth = ctx.measureText(labelText).width + 8;
      ctx.fillStyle = '#F5F0E8ee';
      ctx.fillRect(avatarX - labelWidth / 2, avatarY + 16, labelWidth, 18);
      ctx.strokeStyle = '#2563EB40';
      ctx.lineWidth = 1;
      ctx.strokeRect(avatarX - labelWidth / 2, avatarY + 16, labelWidth, 18);

      ctx.fillStyle = '#1C1917';
      ctx.fillText(labelText, avatarX, avatarY + 25);
      ctx.restore();
    }
  }

  destroy(): void {
    this.stop();
    this.wiggle.clear();
  }
}

/** Quick bounds check for viewport culling */
function isShapeInBounds(
  shape: ShapeV1,
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
): boolean {
  const { x, y } = shape.position;
  const { width, height } = shape.size;

  if (shape.type === 'freehand' && shape.points?.length) {
    // Use shape.position as origin fallback; for freehand, check any point
    for (const [px, py] of shape.points) {
      if (px >= bounds.minX && px <= bounds.maxX && py >= bounds.minY && py <= bounds.maxY) {
        return true;
      }
    }
    return false;
  }

  // AABB overlap test
  return x + width >= bounds.minX && x <= bounds.maxX &&
         y + height >= bounds.minY && y <= bounds.maxY;
}
