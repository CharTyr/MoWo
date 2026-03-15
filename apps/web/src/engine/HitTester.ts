import RBush from 'rbush';
import type { ShapeV1 } from '@mowo/common';

interface ShapeBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  shapeId: string;
  zIndex: number;
}

/**
 * HitTester uses an R-tree spatial index for efficient shape lookup.
 * Supports bounding-box pre-filter and precise path-based hit testing.
 */
export class HitTester {
  private tree = new RBush<ShapeBBox>();
  private shapes = new Map<string, ShapeV1>();

  /** Rebuild the spatial index from a list of shapes */
  rebuild(shapes: ShapeV1[]): void {
    this.tree.clear();
    this.shapes.clear();

    const items: ShapeBBox[] = [];
    for (const shape of shapes) {
      this.shapes.set(shape.id, shape);
      items.push(shapeToBBox(shape));
    }
    this.tree.load(items);
  }

  /** Add a single shape to the index */
  insert(shape: ShapeV1): void {
    this.shapes.set(shape.id, shape);
    this.tree.insert(shapeToBBox(shape));
  }

  /** Remove a shape and rebuild (R-tree doesn't support efficient single removal) */
  remove(shapeId: string): void {
    this.shapes.delete(shapeId);
    this.rebuildTree();
  }

  /** Update a shape (remove old, insert new) */
  update(shape: ShapeV1): void {
    this.shapes.set(shape.id, shape);
    this.rebuildTree();
  }

  /**
   * Hit test at world coordinates. Returns the topmost shape (highest z-index)
   * that contains the point, or null.
   */
  hitTest(worldX: number, worldY: number): ShapeV1 | null {
    // Bounding-box pre-filter via R-tree
    const candidates = this.tree.search({
      minX: worldX,
      minY: worldY,
      maxX: worldX,
      maxY: worldY,
    });

    if (candidates.length === 0) return null;

    // Sort by z-index descending (topmost first)
    candidates.sort((a, b) => b.zIndex - a.zIndex);

    // Precise hit test for each candidate
    for (const bbox of candidates) {
      const shape = this.shapes.get(bbox.shapeId);
      if (!shape) continue;
      if (isPointInShape(worldX, worldY, shape)) {
        return shape;
      }
    }

    return null;
  }

  /** Get all shapes whose bounding box intersects the given rect */
  queryRect(minX: number, minY: number, maxX: number, maxY: number): ShapeV1[] {
    const results = this.tree.search({ minX, minY, maxX, maxY });
    return results
      .map((r) => this.shapes.get(r.shapeId))
      .filter((s): s is ShapeV1 => s !== undefined);
  }

  private rebuildTree(): void {
    this.tree.clear();
    const items: ShapeBBox[] = [];
    for (const shape of this.shapes.values()) {
      items.push(shapeToBBox(shape));
    }
    this.tree.load(items);
  }
}

/** Compute bounding box for a shape */
function shapeToBBox(shape: ShapeV1): ShapeBBox {
  const { x, y } = shape.position;
  const { width, height } = shape.size;

  if (shape.type === 'freehand' && shape.points?.length) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [px, py] of shape.points) {
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    // Expand by stroke width
    const pad = shape.style.strokeWidth / 2;
    return {
      minX: minX - pad,
      minY: minY - pad,
      maxX: maxX + pad,
      maxY: maxY + pad,
      shapeId: shape.id,
      zIndex: shape.zIndex,
    };
  }

  return {
    minX: x,
    minY: y,
    maxX: x + width,
    maxY: y + height,
    shapeId: shape.id,
    zIndex: shape.zIndex,
  };
}

/** Precise point-in-shape test */
function isPointInShape(worldX: number, worldY: number, shape: ShapeV1): boolean {
  const { x, y } = shape.position;
  const { width, height } = shape.size;

  switch (shape.type) {
    case 'freehand':
      return isPointNearPath(worldX, worldY, shape.points ?? [], shape.style.strokeWidth);

    case 'rectangle':
    case 'text':
    case 'image':
      return worldX >= x && worldX <= x + width && worldY >= y && worldY <= y + height;

    case 'ellipse': {
      const cx = x + width / 2;
      const cy = y + height / 2;
      const rx = width / 2;
      const ry = height / 2;
      if (rx === 0 || ry === 0) return false;
      const dx = worldX - cx;
      const dy = worldY - cy;
      return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
    }

    default:
      return false;
  }
}

/** Check if a point is within strokeWidth/2 of any segment in a path */
function isPointNearPath(px: number, py: number, points: number[][], strokeWidth: number): boolean {
  const threshold = Math.max(strokeWidth / 2, 4); // min 4px hit area
  const thresholdSq = threshold * threshold;

  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    if (distToSegmentSq(px, py, ax, ay, bx, by) <= thresholdSq) {
      return true;
    }
  }

  // Single point: check distance to the point itself
  if (points.length === 1) {
    const [ax, ay] = points[0];
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy <= thresholdSq;
  }

  return false;
}

/** Squared distance from point (px,py) to segment (ax,ay)-(bx,by) */
function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    const ex = px - ax;
    const ey = py - ay;
    return ex * ex + ey * ey;
  }

  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const closestX = ax + t * dx;
  const closestY = ay + t * dy;
  const ex = px - closestX;
  const ey = py - closestY;
  return ex * ex + ey * ey;
}
