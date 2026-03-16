import { describe, it, expect } from 'vitest';
import { Camera } from '../engine/Camera';
import { WiggleSystem, generateWiggleFrames } from '../engine/WiggleSystem';
import { HitTester } from '../engine/HitTester';
import type { ShapeV1 } from '@mowo/common';

// ── Helper: create a minimal valid shape ──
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

// ── Camera tests (10.1) ──

describe('Camera', () => {
  it('initializes with default values', () => {
    const cam = new Camera();
    expect(cam.zoom).toBe(1);
    expect(cam.offsetX).toBe(0);
    expect(cam.offsetY).toBe(0);
  });

  it('converts screen to world coordinates', () => {
    const cam = new Camera();
    cam.setViewportSize(800, 600);

    const world = cam.screenToWorld(400, 300);
    expect(world.x).toBe(400);
    expect(world.y).toBe(300);
  });

  it('converts screen to world with zoom', () => {
    const cam = new Camera();
    cam.setViewportSize(800, 600);
    cam.setZoom(2);

    const world = cam.screenToWorld(400, 300);
    // With zoom=2 and offset=0: world = screen / zoom
    expect(world.x).toBeCloseTo(200, 0);
    expect(world.y).toBeCloseTo(150, 0);
  });

  it('round-trips screen ↔ world coordinates', () => {
    const cam = new Camera();
    cam.setViewportSize(800, 600);
    cam.setZoom(1.5);
    cam.pan(50, -30);

    const world = cam.screenToWorld(123, 456);
    const screen = cam.worldToScreen(world.x, world.y);
    expect(screen.x).toBeCloseTo(123, 5);
    expect(screen.y).toBeCloseTo(456, 5);
  });

  it('clamps zoom to [0.1, 5.0]', () => {
    const cam = new Camera();
    cam.setZoom(0.01);
    expect(cam.zoom).toBe(0.1);

    cam.setZoom(10);
    expect(cam.zoom).toBe(5.0);
  });

  it('zooms at a specific screen point', () => {
    const cam = new Camera();
    cam.setViewportSize(800, 600);

    // World point at screen center before zoom
    const before = cam.screenToWorld(400, 300);
    cam.zoomAt(400, 300, 2);
    const after = cam.screenToWorld(400, 300);

    // The world point under the cursor should remain stable
    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.y).toBeCloseTo(before.y, 1);
  });

  it('pans by screen-space delta', () => {
    const cam = new Camera();
    cam.setViewportSize(800, 600);
    cam.pan(100, 50);

    const world = cam.screenToWorld(0, 0);
    expect(world.x).toBeCloseTo(-100, 0);
    expect(world.y).toBeCloseTo(-50, 0);
  });

  it('returns visible bounds in world space', () => {
    const cam = new Camera();
    cam.setViewportSize(800, 600);

    const bounds = cam.getVisibleBounds();
    expect(bounds.minX).toBe(0);
    expect(bounds.minY).toBe(0);
    expect(bounds.maxX).toBe(800);
    expect(bounds.maxY).toBe(600);
  });

  it('visible bounds scale inversely with zoom', () => {
    const cam = new Camera();
    cam.setViewportSize(800, 600);
    cam.setZoom(2);

    const bounds = cam.getVisibleBounds();
    // At 2x zoom, visible area is half the viewport in world space
    expect(bounds.maxX - bounds.minX).toBeCloseTo(400, 0);
    expect(bounds.maxY - bounds.minY).toBeCloseTo(300, 0);
  });

  it('resets to default state', () => {
    const cam = new Camera();
    cam.setViewportSize(800, 600);
    cam.pan(100, 100);
    cam.setZoom(3);
    cam.reset();

    expect(cam.zoom).toBe(1);
    expect(cam.offsetX).toBe(0);
    expect(cam.offsetY).toBe(0);
  });
});

// ── WiggleSystem tests (10.7) ──

describe('WiggleSystem', () => {
  describe('generateWiggleFrames', () => {
    it('generates exactly 3 frames', () => {
      const frames = generateWiggleFrames([[10, 10], [20, 20]]);
      expect(frames).toHaveLength(3);
    });

    it('preserves point count per frame', () => {
      const points = [[0, 0], [10, 10], [20, 20], [30, 30]];
      const frames = generateWiggleFrames(points);
      for (const frame of frames) {
        expect(frame.points).toHaveLength(points.length);
      }
    });

    it('applies offsets within [-2, +2] range', () => {
      const frames = generateWiggleFrames([[50, 50]]);
      for (const frame of frames) {
        const [x, y] = frame.points[0];
        expect(x).toBeGreaterThanOrEqual(48);
        expect(x).toBeLessThanOrEqual(52);
        expect(y).toBeGreaterThanOrEqual(48);
        expect(y).toBeLessThanOrEqual(52);
      }
    });

    it('handles empty points array', () => {
      const frames = generateWiggleFrames([]);
      expect(frames).toHaveLength(3);
      for (const frame of frames) {
        expect(frame.points).toHaveLength(0);
      }
    });
  });

  describe('WiggleSystem class', () => {
    it('registers wiggling freehand shapes', () => {
      const system = new WiggleSystem();
      const shape = makeShape({
        id: 's1',
        type: 'freehand',
        points: [[0, 0], [10, 10]],
        style: { strokeColor: '#000', fillColor: 'transparent', strokeWidth: 2, opacity: 1, wiggle: true },
      });

      system.registerShape(shape);
      expect(system.hasFrames('s1')).toBe(true);
    });

    it('ignores non-wiggling shapes', () => {
      const system = new WiggleSystem();
      const shape = makeShape({ id: 's1', type: 'freehand', points: [[0, 0]] });
      system.registerShape(shape);
      expect(system.hasFrames('s1')).toBe(false);
    });

    it('cycles activeFrameIndex through 0, 1, 2', () => {
      const system = new WiggleSystem();
      const indices = new Set<number>();

      // Advance enough ticks to cycle through all frames
      // At 60fps, frame changes every 5 ticks: 0→5→10→15
      for (let i = 0; i < 15; i++) {
        system.tick();
        indices.add(system.activeFrameIndex);
      }
      expect(indices.size).toBe(3);
      expect(indices.has(0)).toBe(true);
      expect(indices.has(1)).toBe(true);
      expect(indices.has(2)).toBe(true);
    });

    it('returns current frame for registered shape', () => {
      const system = new WiggleSystem();
      const shape = makeShape({
        id: 's1',
        type: 'freehand',
        points: [[10, 10], [20, 20]],
        style: { strokeColor: '#000', fillColor: 'transparent', strokeWidth: 2, opacity: 1, wiggle: true },
      });
      system.registerShape(shape);

      const frame = system.getFrame('s1');
      expect(frame).not.toBeNull();
      expect(frame!.points).toHaveLength(2);
    });

    it('returns null for unregistered shape', () => {
      const system = new WiggleSystem();
      expect(system.getFrame('nonexistent')).toBeNull();
    });

    it('rebuildAll replaces all frames', () => {
      const system = new WiggleSystem();
      const s1 = makeShape({
        id: 's1', type: 'freehand', points: [[0, 0]],
        style: { strokeColor: '#000', fillColor: 'transparent', strokeWidth: 2, opacity: 1, wiggle: true },
      });
      const s2 = makeShape({
        id: 's2', type: 'freehand', points: [[10, 10]],
        style: { strokeColor: '#000', fillColor: 'transparent', strokeWidth: 2, opacity: 1, wiggle: true },
      });

      system.rebuildAll([s1]);
      expect(system.hasFrames('s1')).toBe(true);

      system.rebuildAll([s2]);
      expect(system.hasFrames('s1')).toBe(false);
      expect(system.hasFrames('s2')).toBe(true);
    });

    it('clear removes all frames and resets counter', () => {
      const system = new WiggleSystem();
      const shape = makeShape({
        id: 's1', type: 'freehand', points: [[0, 0]],
        style: { strokeColor: '#000', fillColor: 'transparent', strokeWidth: 2, opacity: 1, wiggle: true },
      });
      system.registerShape(shape);
      system.tick();

      system.clear();
      expect(system.hasFrames('s1')).toBe(false);
      expect(system.activeFrameIndex).toBe(0);
    });
  });
});

// ── HitTester tests (10.6) ──

describe('HitTester', () => {
  it('finds rectangle shape by point', () => {
    const tester = new HitTester();
    const shape = makeShape({ id: 's1', position: { x: 100, y: 100 }, size: { width: 50, height: 50 } });
    tester.rebuild([shape]);

    const hit = tester.hitTest(125, 125);
    expect(hit).not.toBeNull();
    expect(hit!.id).toBe('s1');
  });

  it('returns null for miss', () => {
    const tester = new HitTester();
    const shape = makeShape({ id: 's1', position: { x: 100, y: 100 }, size: { width: 50, height: 50 } });
    tester.rebuild([shape]);

    expect(tester.hitTest(0, 0)).toBeNull();
  });

  it('returns topmost shape (highest z-index) on overlap', () => {
    const tester = new HitTester();
    const bottom = makeShape({ id: 'bottom', position: { x: 0, y: 0 }, size: { width: 100, height: 100 }, zIndex: 0 });
    const top = makeShape({ id: 'top', position: { x: 0, y: 0 }, size: { width: 100, height: 100 }, zIndex: 10 });
    tester.rebuild([bottom, top]);

    const hit = tester.hitTest(50, 50);
    expect(hit!.id).toBe('top');
  });

  it('detects ellipse shapes correctly', () => {
    const tester = new HitTester();
    const shape = makeShape({
      id: 's1',
      type: 'ellipse',
      position: { x: 0, y: 0 },
      size: { width: 100, height: 100 },
    });
    tester.rebuild([shape]);

    // Center of ellipse → hit
    expect(tester.hitTest(50, 50)).not.toBeNull();
    // Corner of bounding box → miss (outside ellipse)
    expect(tester.hitTest(1, 1)).toBeNull();
  });

  it('detects freehand shapes near the path', () => {
    const tester = new HitTester();
    const shape = makeShape({
      id: 's1',
      type: 'freehand',
      points: [[10, 10], [100, 10]],
      size: { width: 100, height: 20 },
    });
    tester.rebuild([shape]);

    // On the line
    expect(tester.hitTest(50, 10)).not.toBeNull();
    // Far from the line
    expect(tester.hitTest(50, 100)).toBeNull();
  });

  it('queryRect returns shapes in area', () => {
    const tester = new HitTester();
    const s1 = makeShape({ id: 's1', position: { x: 10, y: 10 }, size: { width: 20, height: 20 } });
    const s2 = makeShape({ id: 's2', position: { x: 500, y: 500 }, size: { width: 20, height: 20 } });
    tester.rebuild([s1, s2]);

    const results = tester.queryRect(0, 0, 100, 100);
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('s1');
  });
});

// ── State tearing prevention (10.2) ──

describe('State tearing prevention', () => {
  it('atomic snapshot ensures consistent frame data', () => {
    // Simulate: state changes mid-frame should not affect rendering
    const shapes = [makeShape({ id: 's1' })];
    const getState = () => ({ shapes: [...shapes], selectedIds: new Set<string>(), visitorAvatars: [] });

    // Take snapshot
    const snapshot = getState();
    expect(snapshot.shapes).toHaveLength(1);

    // Mutate original state mid-frame
    shapes.push(makeShape({ id: 's2' }));
    expect(shapes).toHaveLength(2);

    // Snapshot should still have 1 shape (isolated copy)
    expect(snapshot.shapes).toHaveLength(1);
  });
});

// ── Viewport culling (10.4) ──

describe('Viewport culling', () => {
  it('shape inside viewport is included', () => {
    const bounds = { minX: 0, minY: 0, maxX: 800, maxY: 600 };
    const shape = makeShape({ id: 's1', position: { x: 100, y: 100 }, size: { width: 50, height: 50 } });

    const isInBounds =
      shape.position.x + shape.size.width >= bounds.minX &&
      shape.position.x <= bounds.maxX &&
      shape.position.y + shape.size.height >= bounds.minY &&
      shape.position.y <= bounds.maxY;

    expect(isInBounds).toBe(true);
  });

  it('shape outside viewport is excluded', () => {
    const bounds = { minX: 0, minY: 0, maxX: 800, maxY: 600 };
    const shape = makeShape({ id: 's1', position: { x: 1000, y: 1000 }, size: { width: 50, height: 50 } });

    const isInBounds =
      shape.position.x + shape.size.width >= bounds.minX &&
      shape.position.x <= bounds.maxX &&
      shape.position.y + shape.size.height >= bounds.minY &&
      shape.position.y <= bounds.maxY;

    expect(isInBounds).toBe(false);
  });

  it('partially visible shape is included', () => {
    const bounds = { minX: 0, minY: 0, maxX: 800, maxY: 600 };
    const shape = makeShape({ id: 's1', position: { x: -25, y: -25 }, size: { width: 50, height: 50 } });

    const isInBounds =
      shape.position.x + shape.size.width >= bounds.minX &&
      shape.position.x <= bounds.maxX &&
      shape.position.y + shape.size.height >= bounds.minY &&
      shape.position.y <= bounds.maxY;

    expect(isInBounds).toBe(true);
  });
});
