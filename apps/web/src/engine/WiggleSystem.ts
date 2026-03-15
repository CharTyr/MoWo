import type { ShapeV1 } from '@mowo/common';

const WIGGLE_OFFSETS = [-2, -1, -1, 0, 1, 1, 2] as const;
const FRAME_COUNT = 3;
const WIGGLE_FPS = 12;
const SYSTEM_FPS = 60;
/** Advance wiggle frame every N system frames (60 / 12 = 5) */
const FRAMES_PER_WIGGLE_TICK = Math.round(SYSTEM_FPS / WIGGLE_FPS);

function randomOffset(): number {
  return WIGGLE_OFFSETS[Math.floor(Math.random() * WIGGLE_OFFSETS.length)];
}

export interface WiggleFrame {
  points: number[][];
}

/**
 * Generate 3 wiggle frame variants for a set of points.
 * Each frame applies a small random offset to every point.
 */
export function generateWiggleFrames(points: number[][]): WiggleFrame[] {
  const frames: WiggleFrame[] = [];
  for (let f = 0; f < FRAME_COUNT; f++) {
    frames.push({
      points: points.map(([x, y]) => [x + randomOffset(), y + randomOffset()]),
    });
  }
  return frames;
}

/**
 * WiggleSystem manages wiggle frame variants for all shapes in a room.
 * Frames are memory-only and regenerated on room load.
 */
export class WiggleSystem {
  /** shapeId → WiggleFrame[3] */
  private frames = new Map<string, WiggleFrame[]>();
  private frameCounter = 0;

  /** Current active frame index (0, 1, or 2), cycling at 12 FPS */
  get activeFrameIndex(): number {
    return Math.floor(this.frameCounter / FRAMES_PER_WIGGLE_TICK) % FRAME_COUNT;
  }

  /** Advance the frame counter (call every requestAnimationFrame) */
  tick(): void {
    this.frameCounter++;
  }

  /** Generate and cache wiggle frames for a shape */
  registerShape(shape: ShapeV1): void {
    if (!shape.style.wiggle) return;
    if (shape.type === 'freehand' && shape.points?.length) {
      this.frames.set(shape.id, generateWiggleFrames(shape.points));
    }
  }

  /** Remove cached frames for a shape */
  unregisterShape(shapeId: string): void {
    this.frames.delete(shapeId);
  }

  /** Regenerate all frames from a shape list (called on room load) */
  rebuildAll(shapes: ShapeV1[]): void {
    this.frames.clear();
    for (const shape of shapes) {
      this.registerShape(shape);
    }
  }

  /** Get the current wiggle frame for a shape, or null if not wiggling */
  getFrame(shapeId: string): WiggleFrame | null {
    const shapeFrames = this.frames.get(shapeId);
    if (!shapeFrames) return null;
    return shapeFrames[this.activeFrameIndex];
  }

  /** Check if a shape has wiggle frames registered */
  hasFrames(shapeId: string): boolean {
    return this.frames.has(shapeId);
  }

  /** Clear all cached frames */
  clear(): void {
    this.frames.clear();
    this.frameCounter = 0;
  }
}
