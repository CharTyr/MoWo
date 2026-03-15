const WORLD_WIDTH = 4000;
const WORLD_HEIGHT = 4000;
const OVERSCROLL = 500;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 5.0;

/**
 * Camera manages the viewport transform for the canvas.
 * Uses a 2D affine transform: scale then translate.
 */
export class Camera {
  private _zoom = 1;
  private _offsetX = 0;
  private _offsetY = 0;
  private _viewportWidth = 0;
  private _viewportHeight = 0;

  get zoom(): number { return this._zoom; }
  get offsetX(): number { return this._offsetX; }
  get offsetY(): number { return this._offsetY; }
  get viewportWidth(): number { return this._viewportWidth; }
  get viewportHeight(): number { return this._viewportHeight; }

  setViewportSize(width: number, height: number): void {
    this._viewportWidth = width;
    this._viewportHeight = height;
    this.clamp();
  }

  /** Pan by screen-space delta */
  pan(dx: number, dy: number): void {
    this._offsetX += dx;
    this._offsetY += dy;
    this.clamp();
  }

  /** Zoom towards a screen-space point */
  zoomAt(screenX: number, screenY: number, factor: number): void {
    const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this._zoom * factor));
    if (newZoom === this._zoom) return;

    // Adjust offset so the world point under the cursor stays fixed
    const worldX = (screenX - this._offsetX) / this._zoom;
    const worldY = (screenY - this._offsetY) / this._zoom;

    this._zoom = newZoom;
    this._offsetX = screenX - worldX * this._zoom;
    this._offsetY = screenY - worldY * this._zoom;
    this.clamp();
  }

  /** Set zoom directly (for programmatic control) */
  setZoom(zoom: number): void {
    this._zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
    this.clamp();
  }

  /** Convert screen coordinates to world coordinates */
  screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
    return {
      x: (screenX - this._offsetX) / this._zoom,
      y: (screenY - this._offsetY) / this._zoom,
    };
  }

  /** Convert world coordinates to screen coordinates */
  worldToScreen(worldX: number, worldY: number): { x: number; y: number } {
    return {
      x: worldX * this._zoom + this._offsetX,
      y: worldY * this._zoom + this._offsetY,
    };
  }

  /** Apply camera transform to a CanvasRenderingContext2D */
  applyTransform(ctx: CanvasRenderingContext2D): void {
    ctx.setTransform(this._zoom, 0, 0, this._zoom, this._offsetX, this._offsetY);
  }

  /** Get the visible world-space bounding box */
  getVisibleBounds(): { minX: number; minY: number; maxX: number; maxY: number } {
    const topLeft = this.screenToWorld(0, 0);
    const bottomRight = this.screenToWorld(this._viewportWidth, this._viewportHeight);
    return {
      minX: topLeft.x,
      minY: topLeft.y,
      maxX: bottomRight.x,
      maxY: bottomRight.y,
    };
  }

  /** Reset camera to default position */
  reset(): void {
    this._zoom = 1;
    this._offsetX = 0;
    this._offsetY = 0;
  }

  /** Clamp offset to prevent scrolling too far outside world bounds */
  private clamp(): void {
    const scaledW = WORLD_WIDTH * this._zoom;
    const scaledH = WORLD_HEIGHT * this._zoom;
    const pad = OVERSCROLL;

    // minOffset: right/bottom edge of world at left/top of viewport + pad
    // maxOffset: left/top edge of world at right/bottom of viewport - pad
    const minX = this._viewportWidth - scaledW - pad;
    const maxX = pad;
    const minY = this._viewportHeight - scaledH - pad;
    const maxY = pad;

    if (minX < maxX) {
      this._offsetX = Math.min(maxX, Math.max(minX, this._offsetX));
    }
    if (minY < maxY) {
      this._offsetY = Math.min(maxY, Math.max(minY, this._offsetY));
    }
  }
}
