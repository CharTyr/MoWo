import sharp from 'sharp';

interface AvatarStrokeInput {
  id: string;
  points: number[][];
  style: {
    strokeColor: string;
    strokeWidth: number;
  };
}

interface AvatarInput {
  strokes: AvatarStrokeInput[];
  frameSize: { width: number; height: number };
  backgroundColor?: string;
}

/**
 * Convert avatar stroke points into an SVG polyline element.
 * Uses round linecap/linejoin for a hand-drawn feel.
 */
function strokeToSvgPolyline(stroke: AvatarStrokeInput): string {
  if (stroke.points.length === 0) return '';

  const pts = stroke.points.map(([x, y]) => `${x},${y}`).join(' ');
  const color = escapeXml(stroke.style.strokeColor);
  const width = stroke.style.strokeWidth;

  return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Render avatar strokes to a 64×64 PNG buffer via SVG intermediary.
 * Returns null when the avatar has no drawable content (no strokes or all strokes empty).
 */
export async function renderAvatarPng(avatar: AvatarInput): Promise<Buffer | null> {
  const drawableStrokes = avatar.strokes.filter(s => s.points.length > 0);
  if (drawableStrokes.length === 0) return null;

  const { width, height } = avatar.frameSize;
  const bg = avatar.backgroundColor
    ? `<rect width="${width}" height="${height}" fill="${escapeXml(avatar.backgroundColor)}"/>`
    : '';
  const polylines = drawableStrokes.map(strokeToSvgPolyline).join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${bg}
  ${polylines}
</svg>`;

  return sharp(Buffer.from(svg))
    .png()
    .toBuffer();
}
