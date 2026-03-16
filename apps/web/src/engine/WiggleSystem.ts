import type { ShapeV1, PortalV1 } from '@mowo/common';

const FRAME_COUNT = 3;
const WIGGLE_FPS = 12;
const SYSTEM_FPS = 60;
/** Advance wiggle frame every N system frames (60 / 12 = 5) */
const FRAMES_PER_WIGGLE_TICK = Math.round(SYSTEM_FPS / WIGGLE_FPS);

export enum WiggleIntensity {
  SUBTLE = 1,
  NORMAL = 2,
  INTENSE = 4,
}

function randomOffset(intensity: number): number {
  return (Math.random() - 0.5) * intensity * 2;
}

export interface WiggleFrame {
  points: number[][];
  offsetX?: number;
  offsetY?: number;
  rotation?: number;
}

/**
 * Generate 3 wiggle frame variants for a set of points.
 * Each frame applies a random offset based on intensity.
 */
export function generateWiggleFrames(points: number[][], intensity = WiggleIntensity.NORMAL): WiggleFrame[] {
  const frames: WiggleFrame[] = [];
  for (let f = 0; f < FRAME_COUNT; f++) {
    frames.push({
      points: points.map(([x, y]) => [x + randomOffset(intensity), y + randomOffset(intensity)]),
    });
  }
  return frames;
}

function generateTransformFrames(
  intensity = WiggleIntensity.NORMAL,
  rotationFactor = 0.01,
): WiggleFrame[] {
  const frames: WiggleFrame[] = [];
  for (let f = 0; f < FRAME_COUNT; f++) {
    frames.push({
      points: [],
      offsetX: randomOffset(intensity),
      offsetY: randomOffset(intensity),
      rotation: randomOffset(intensity) * rotationFactor,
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
  registerShape(shape: ShapeV1, portalShapeIds?: Set<string>): void {
    if (!shape.style.wiggle) return;
    const intensity = portalShapeIds?.has(shape.id) ? WiggleIntensity.INTENSE : WiggleIntensity.NORMAL;

    if (shape.type === 'freehand' && shape.points?.length) {
      this.frames.set(shape.id, generateWiggleFrames(shape.points, intensity));
      return;
    }

    this.frames.set(shape.id, generateTransformFrames(intensity));
  }

  /** Remove cached frames for a shape */
  unregisterShape(shapeId: string): void {
    this.frames.delete(shapeId);
  }

  /** Regenerate all frames from a shape list (called on room load) */
  rebuildAll(shapes: ShapeV1[], portals?: PortalV1[]): void {
    this.frames.clear();
    const portalShapeIds = new Set(portals?.map((p) => p.shapeId) ?? []);
    for (const shape of shapes) {
      this.registerShape(shape, portalShapeIds);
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
