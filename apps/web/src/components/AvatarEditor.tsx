import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { authStore, isAvatarEmpty } from '../store/authStore';
import { saveAvatar } from '../lib/api';
import { generateWiggleFrames } from '../engine/WiggleSystem';

const DISPLAY_SIZE = 256;
const STORED_SIZE = 64;
const SCALE = DISPLAY_SIZE / STORED_SIZE; // 4
const MAX_STROKES = 20;
const MAX_POINTS_PER_STROKE = 500;
const MAX_UNDO = 20;

const CRAYON_PALETTE = [
  '#2D2926', '#6B5E54', '#A69888', '#D4C8BC', '#FFF8F0', // Row 1 (基础)
  '#D94F4F', '#E8873C', '#F2C94C', '#E06B8D', '#C74B8A', // Row 2 (暖色)
  '#4A90D9', '#5BAE7C', '#8B6FC0', '#4DB6AC', '#5C7AEA', // Row 3 (冷色)
  '#F4A4B8', '#F9D09B', '#A8D8B9', '#A4C4E8', '#C4AAD8'  // Row 4 (柔和)
];

interface AvatarStroke {
  id: string;
  points: number[][];
  style: { strokeColor: string; strokeWidth: number };
}

interface AvatarEditorProps {
  /** If true, user cannot close without saving at least 1 stroke */
  forced?: boolean;
}

export function AvatarEditor({ forced = false }: AvatarEditorProps) {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<AvatarStroke[]>([]);
  const [undoStack, setUndoStack] = useState<AvatarStroke[][]>([]);
  const [color, setColor] = useState('#000000');
  const [width, setWidth] = useState(2);
  const [drawing, setDrawing] = useState(false);
  const [currentPoints, setCurrentPoints] = useState<number[][]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Load existing avatar on mount
  useEffect(() => {
    const user = authStore.getState().user;
    if (user?.avatarJson) {
      const avatar = user.avatarJson as { strokes?: AvatarStroke[] };
      if (avatar.strokes?.length) setStrokes(avatar.strokes);
    }
  }, []);

  // Redraw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, DISPLAY_SIZE, DISPLAY_SIZE);

    // Background
    ctx.fillStyle = '#FFF8F0'; // --paper
    ctx.fillRect(0, 0, DISPLAY_SIZE, DISPLAY_SIZE);

    // Grid lines for reference
    ctx.strokeStyle = '#A6988840'; // --ink-faint with opacity
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= STORED_SIZE; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i * SCALE, 0);
      ctx.lineTo(i * SCALE, DISPLAY_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * SCALE);
      ctx.lineTo(DISPLAY_SIZE, i * SCALE);
      ctx.stroke();
    }

    // Draw strokes (scaled up)
    for (const stroke of strokes) {
      drawStroke(ctx, stroke, SCALE);
    }

    // Draw current stroke being drawn
    if (currentPoints.length > 0) {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width * SCALE;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(currentPoints[0][0] * SCALE, currentPoints[0][1] * SCALE);
      for (let i = 1; i < currentPoints.length; i++) {
        ctx.lineTo(currentPoints[i][0] * SCALE, currentPoints[i][1] * SCALE);
      }
      ctx.stroke();
    }
  }, [strokes, currentPoints, color, width]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (strokes.length >= MAX_STROKES) return;
    setDrawing(true);
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) / SCALE;
    const y = (e.clientY - rect.top) / SCALE;
    setCurrentPoints([[x, y]]);
  }, [strokes.length]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!drawing) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = (e.clientX - rect.left) / SCALE;
    const y = (e.clientY - rect.top) / SCALE;
    setCurrentPoints((prev) => {
      if (prev.length >= MAX_POINTS_PER_STROKE) return prev;
      return [...prev, [x, y]];
    });
  }, [drawing]);

  const onPointerUp = useCallback(() => {
    if (!drawing) return;
    setDrawing(false);
    if (currentPoints.length < 2) { setCurrentPoints([]); return; }

    const newStroke: AvatarStroke = {
      id: `s_${Date.now()}_${strokes.length}`,
      points: currentPoints,
      style: { strokeColor: color, strokeWidth: width },
    };

    setUndoStack((prev) => [...prev.slice(-MAX_UNDO + 1), strokes]);
    setStrokes((prev) => [...prev, newStroke]);
    setCurrentPoints([]);
  }, [drawing, currentPoints, color, width, strokes]);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setStrokes(prev);
  };

  const handleClear = () => {
    setUndoStack((prev) => [...prev.slice(-MAX_UNDO + 1), strokes]);
    setStrokes([]);
  };

  const handleSave = async () => {
    if (forced && strokes.length === 0) {
      setError('Draw at least 1 stroke!');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const avatar = {
        strokes,
        frameSize: { width: STORED_SIZE, height: STORED_SIZE },
      };
      const result = await saveAvatar(avatar);
      authStore.getState().updateAvatar(result.avatar, result.avatarPngUrl);
      navigate('/', { replace: true });
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={styles.overlay} className="paper-texture">
      <div style={styles.modal} className="sketchy-card animate-paper-in">
        <h2 style={styles.title}>Draw Your Avatar</h2>
        <div style={styles.content}>
          {/* Editor canvas */}
          <div style={styles.editorArea}>
            <canvas
              ref={canvasRef}
              width={DISPLAY_SIZE}
              height={DISPLAY_SIZE}
              style={styles.canvas}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={onPointerUp}
              className="sketchy-border"
            />
            <div style={styles.counter}>{strokes.length}/{MAX_STROKES}</div>
          </div>

          {/* Preview */}
          <div style={styles.previewArea}>
            <p style={styles.previewLabel}>Preview</p>
            <WigglePreview strokes={strokes} size={32} />
            <WigglePreview strokes={strokes} size={24} />
          </div>
        </div>

        {/* Color palette */}
        <div style={styles.palette}>
          {CRAYON_PALETTE.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              style={{
                ...styles.colorBtn,
                backgroundColor: c,
                ...(color === c ? styles.colorBtnActive : {}),
              }}
              className={color === c ? 'sketchy-border' : ''}
            />
          ))}
        </div>

        {/* Width slider */}
        <div style={styles.controls}>
          <label style={styles.label}>{width}px</label>
          <input type="range" min={1} max={6} value={width} onChange={(e) => setWidth(Number(e.target.value))} style={styles.slider} />
          <button onClick={handleUndo} style={styles.actionBtn} disabled={undoStack.length === 0} className="sketchy-border">Undo</button>
          <button onClick={handleClear} style={styles.actionBtn} className="sketchy-border">Clear</button>
        </div>

        {error && <p style={styles.error}>{error}</p>}

        <button onClick={handleSave} disabled={saving} style={styles.saveBtn} className="sketchy-border">
          {saving ? 'Saving...' : 'Save Avatar'}
        </button>
      </div>
    </div>
  );
}

/** Wiggle preview at actual rendered size (12 FPS) */
function WigglePreview({ strokes, size }: { strokes: AvatarStroke[]; size: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const scale = size / STORED_SIZE;

    // Generate wiggle frames for each stroke
    const wiggleData = strokes.map((s) => ({
      stroke: s,
      frames: generateWiggleFrames(s.points),
    }));

    let animId = 0;
    let systemFrame = 0;

    const draw = () => {
      systemFrame++;
      // 12 FPS: update every 5 system frames
      if (systemFrame % 5 !== 0) { animId = requestAnimationFrame(draw); return; }

      frameRef.current = (frameRef.current + 1) % 3;
      ctx.clearRect(0, 0, size, size);

      // Background for preview
      ctx.fillStyle = '#FFF8F0';
      ctx.fillRect(0, 0, size, size);

      for (const { stroke, frames } of wiggleData) {
        const frame = frames[frameRef.current];
        ctx.beginPath();
        ctx.strokeStyle = stroke.style.strokeColor;
        ctx.lineWidth = stroke.style.strokeWidth * scale;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (frame.points.length > 0) {
          ctx.moveTo(frame.points[0][0] * scale, frame.points[0][1] * scale);
          for (let i = 1; i < frame.points.length; i++) {
            ctx.lineTo(frame.points[i][0] * scale, frame.points[i][1] * scale);
          }
        }
        ctx.stroke();
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [strokes, size]);

  return <canvas ref={canvasRef} width={size} height={size} style={{ border: '1.5px solid var(--ink-faint)', borderRadius: '50%', background: 'var(--paper)' }} className="animate-wiggle-subtle" />;
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: AvatarStroke, scale: number) {
  if (stroke.points.length === 0) return;
  ctx.beginPath();
  ctx.strokeStyle = stroke.style.strokeColor;
  ctx.lineWidth = stroke.style.strokeWidth * scale;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.moveTo(stroke.points[0][0] * scale, stroke.points[0][1] * scale);
  for (let i = 1; i < stroke.points.length; i++) {
    ctx.lineTo(stroke.points[i][0] * scale, stroke.points[i][1] * scale);
  }
  ctx.stroke();
}

const styles: Record<string, React.CSSProperties> = {
  overlay: { position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 'var(--z-modal)' },
  modal: { padding: 'var(--space-6)', maxWidth: 440, display: 'flex', flexDirection: 'column', alignItems: 'center' },
  title: { textAlign: 'center', margin: '0 0 var(--space-4)', color: 'var(--ink)', fontFamily: 'var(--font-display)', fontSize: 'var(--text-xl)' },
  content: { display: 'flex', gap: 'var(--space-4)', alignItems: 'flex-start' },
  editorArea: { position: 'relative' },
  canvas: { cursor: 'crosshair', touchAction: 'none', background: 'var(--paper)' },
  counter: { position: 'absolute', bottom: 4, right: 8, fontSize: 'var(--text-xs)', color: 'var(--ink-faint)', fontFamily: 'var(--font-ui)' },
  previewArea: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-2)' },
  previewLabel: { fontSize: 'var(--text-xs)', color: 'var(--ink-soft)', margin: 0, fontFamily: 'var(--font-ui)', fontWeight: 'bold' },
  palette: { display: 'flex', gap: 4, marginTop: 'var(--space-4)', flexWrap: 'wrap', justifyContent: 'center' },
  colorBtn: { width: 22, height: 22, borderRadius: '50%', border: '1.5px solid var(--ink-faint)', cursor: 'pointer', padding: 0 },
  colorBtnActive: { transform: 'scale(1.1)', borderColor: 'var(--ink)' },
  controls: { display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginTop: 'var(--space-3)', justifyContent: 'center' },
  label: { fontSize: 'var(--text-sm)', color: 'var(--ink-soft)', fontFamily: 'var(--font-ui)' },
  slider: { width: 80, accentColor: 'var(--crayon-blue)' },
  actionBtn: { padding: '4px 12px', fontSize: 'var(--text-sm)', background: 'var(--paper-alt)', cursor: 'pointer', fontFamily: 'var(--font-body)' },
  error: { color: 'var(--crayon-red)', fontSize: 'var(--text-sm)', textAlign: 'center', margin: '8px 0 0' },
  saveBtn: { width: '100%', padding: 12, background: 'var(--crayon-blue)', color: '#fff', border: 'none', cursor: 'pointer', fontSize: 'var(--text-base)', marginTop: 'var(--space-4)', fontWeight: 'bold' },
};
