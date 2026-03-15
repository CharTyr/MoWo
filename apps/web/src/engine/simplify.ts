/**
 * Douglas-Peucker line simplification (client-side).
 * Reduces the number of points in a polyline while preserving its shape.
 */
export function simplifyPoints(points: number[][], tolerance: number): number[][] {
  if (points.length <= 2) return points;

  const sqTol = tolerance * tolerance;
  const result = douglasPeucker(points, 0, points.length - 1, sqTol);

  // Always include first and last point
  return [points[0], ...result, points[points.length - 1]];
}

function douglasPeucker(points: number[][], start: number, end: number, sqTol: number): number[][] {
  if (end - start < 2) return [];

  let maxDist = 0;
  let maxIdx = start;

  const [ax, ay] = points[start];
  const [bx, by] = points[end];

  for (let i = start + 1; i < end; i++) {
    const d = sqDistToSegment(points[i][0], points[i][1], ax, ay, bx, by);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }

  if (maxDist <= sqTol) return [];

  const left = douglasPeucker(points, start, maxIdx, sqTol);
  const right = douglasPeucker(points, maxIdx, end, sqTol);

  return [...left, points[maxIdx], ...right];
}

function sqDistToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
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

  const cx = ax + t * dx;
  const cy = ay + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}
