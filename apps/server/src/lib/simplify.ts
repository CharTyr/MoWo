// Douglas-Peucker line simplification
export function simplifyPoints(points: number[][], epsilon: number): number[][] {
  if (points.length <= 2) return points;

  let maxDist = 0;
  let maxIdx = 0;

  const [startX, startY] = points[0];
  const [endX, endY] = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], startX, startY, endX, endY);
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = simplifyPoints(points.slice(0, maxIdx + 1), epsilon);
    const right = simplifyPoints(points.slice(maxIdx), epsilon);
    return left.slice(0, -1).concat(right);
  }

  return [points[0], points[points.length - 1]];
}

function perpendicularDistance(
  point: number[],
  x1: number, y1: number,
  x2: number, y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;

  if (lengthSq === 0) {
    return Math.hypot(point[0] - x1, point[1] - y1);
  }

  const num = Math.abs(dy * point[0] - dx * point[1] + x2 * y1 - y2 * x1);
  return num / Math.sqrt(lengthSq);
}
