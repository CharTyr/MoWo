import type { ShapeV1, BehaviorV1, PortalV1 } from '@mowo/common';

/**
 * Draw visual indicators on shapes in edit mode:
 * - Sparkle icon on shapes that have behaviors bound
 * - Portal glow/pulse on portal-linked shapes
 */
export function drawIndicators(
  ctx: CanvasRenderingContext2D,
  shapes: ShapeV1[],
  behaviors: BehaviorV1[],
  portals: PortalV1[],
  zoom: number,
  frameCounter: number,
): void {
  const behaviorShapeIds = new Set(behaviors.map((b) => b.shapeId));
  const portalShapeIds = new Set(portals.map((p) => p.shapeId));

  for (const shape of shapes) {
    // Sparkle icon for shapes with behaviors
    if (behaviorShapeIds.has(shape.id)) {
      drawSparkle(ctx, shape, zoom);
    }

    // Portal glow for portal-linked shapes
    if (portalShapeIds.has(shape.id)) {
      const portal = portals.find((p) => p.shapeId === shape.id);
      if (portal) {
        drawPortalGlow(ctx, shape, portal.style, zoom, frameCounter);
      }
    }
  }
}

function drawSparkle(ctx: CanvasRenderingContext2D, shape: ShapeV1, zoom: number): void {
  const x = shape.position.x + shape.size.width - 2;
  const y = shape.position.y + 2;
  const size = 10 / zoom;

  ctx.save();
  ctx.fillStyle = '#FFD700';
  ctx.font = `${size}px sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText('✦', x, y);
  ctx.restore();
}

function drawPortalGlow(
  ctx: CanvasRenderingContext2D,
  shape: ShapeV1,
  style: string,
  zoom: number,
  frameCounter: number,
): void {
  const { x, y } = shape.position;
  const { width, height } = shape.size;
  const pad = 3 / zoom;

  ctx.save();

  switch (style) {
    case 'glow': {
      ctx.shadowColor = '#4A90D9';
      ctx.shadowBlur = 8 / zoom;
      ctx.strokeStyle = 'rgba(74, 144, 217, 0.6)';
      ctx.lineWidth = 2 / zoom;
      ctx.strokeRect(x - pad, y - pad, width + pad * 2, height + pad * 2);
      break;
    }
    case 'pulse': {
      const phase = (Math.sin(frameCounter * 0.05) + 1) / 2; // 0..1
      const alpha = 0.3 + phase * 0.5;
      ctx.strokeStyle = `rgba(88, 86, 214, ${alpha})`;
      ctx.lineWidth = (2 + phase * 2) / zoom;
      ctx.strokeRect(x - pad, y - pad, width + pad * 2, height + pad * 2);
      break;
    }
    case 'wiggle-intense':
    default: {
      const offset = Math.sin(frameCounter * 0.1) * 2 / zoom;
      ctx.strokeStyle = 'rgba(255, 45, 85, 0.6)';
      ctx.lineWidth = 2 / zoom;
      ctx.setLineDash([4 / zoom, 3 / zoom]);
      ctx.strokeRect(x - pad + offset, y - pad + offset, width + pad * 2, height + pad * 2);
      ctx.setLineDash([]);
      break;
    }
  }

  ctx.restore();
}
