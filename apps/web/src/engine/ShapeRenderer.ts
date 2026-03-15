import type { ShapeV1 } from '@mowo/common';
import type { WiggleFrame } from './WiggleSystem';

/** Draw a single shape onto a 2D context */
export function drawShape(ctx: CanvasRenderingContext2D, shape: ShapeV1, wiggleFrame?: WiggleFrame | null): void {
  const { x, y } = shape.position;
  const { width, height } = shape.size;
  const { strokeColor, fillColor, strokeWidth, opacity } = shape.style;

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = fillColor;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (shape.rotation !== 0) {
    const cx = x + width / 2;
    const cy = y + height / 2;
    ctx.translate(cx, cy);
    ctx.rotate(shape.rotation);
    ctx.translate(-cx, -cy);
  }

  switch (shape.type) {
    case 'freehand':
      drawFreehand(ctx, shape, wiggleFrame);
      break;
    case 'rectangle':
      drawRectangle(ctx, x, y, width, height, fillColor);
      break;
    case 'ellipse':
      drawEllipse(ctx, x, y, width, height, fillColor);
      break;
    case 'text':
      drawText(ctx, shape);
      break;
    case 'image':
      // Image rendering delegated to asset loader (Phase 13)
      drawImagePlaceholder(ctx, x, y, width, height);
      break;
  }

  ctx.restore();
}

function drawFreehand(ctx: CanvasRenderingContext2D, shape: ShapeV1, wiggleFrame?: WiggleFrame | null): void {
  const points = wiggleFrame?.points ?? shape.points;
  if (!points || points.length === 0) return;

  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);

  if (points.length === 1) {
    // Single point: draw a small dot
    ctx.arc(points[0][0], points[0][1], ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.stroke();
}

function drawRectangle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string): void {
  if (fill && fill !== 'transparent') {
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeRect(x, y, w, h);
}

function drawEllipse(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
  if (fill && fill !== 'transparent') {
    ctx.fill();
  }
  ctx.stroke();
}

function drawText(ctx: CanvasRenderingContext2D, shape: ShapeV1): void {
  const { x, y } = shape.position;
  const content = shape.content ?? '';
  ctx.font = `${Math.max(12, shape.size.height * 0.6)}px "Patrick Hand", cursive, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText(content, x + 4, y + 4, shape.size.width - 8);
  ctx.strokeRect(x, y, shape.size.width, shape.size.height);
}

function drawImagePlaceholder(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.strokeStyle = '#ccc';
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);
}
