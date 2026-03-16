import type { ShapeV1 } from '@mowo/common';
import {
  startTransition,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { behaviorEngine } from '../behaviors/BehaviorEngine';
import { BehaviorSidePanel } from '../components/BehaviorSidePanel';
import { CanvasErrorFallback, ErrorBoundary } from '../components/ErrorBoundary';
import { PresenceBar } from '../components/PresenceBar';
import { ToolBar } from '../components/ToolBar';
import { CanvasEngine } from '../engine/CanvasEngine';
import { DeleteShapeCommand, undoRedo } from '../engine/UndoRedo';
import { getToolHandler } from '../engine/tools';
import { ApiError } from '../lib/api';
import { acceptServerDraft, DraftAutoSaver, keepLocalDraft } from '../lib/draftAutoSave';
import { loadRoom, loadRoomByHandle } from '../lib/roomLoader';
import { useVanillaStore } from '../lib/useVanillaStore';
import { createWsClient, type WsClient } from '../lib/wsClient';
import { executePublishFlow } from '../lib/publishFlow';
import { startAutoSave } from '../engine/draftCache';
import { authStore } from '../store/authStore';
import { modeStore } from '../store/modeStore';
import { presenceStore } from '../store/presenceStore';
import { roomStore } from '../store/roomStore';
import { selectionStore } from '../store/selectionStore';
import { toolStore, type ToolType } from '../store/toolStore';
import { viewportStore } from '../store/viewportStore';

type PageKind = 'roomId' | 'handle';
type LoadStatus = 'loading' | 'ready' | 'error';
type WorkspaceMode = 'edit' | 'visit';

interface RuntimeSummary {
  roomId: string | null;
  ownerHandle: string | null;
  mode: WorkspaceMode;
}

interface ConflictState {
  revision: number;
  snapshot: unknown;
}

interface ToastState {
  kind: 'info' | 'error';
  text: string;
  shapeId?: string;
  x?: number;
  y?: number;
}

const TOOL_SHORTCUTS: Record<string, ToolType> = {
  v: 'select',
  p: 'pencil',
  r: 'rectangle',
  e: 'ellipse',
  t: 'text',
  x: 'eraser',
};

export function RoomPage() {
  const { roomId = '' } = useParams();
  return <WorkshopPage kind="roomId" source={roomId} />;
}

export function RoomByHandlePage() {
  const { handle = '' } = useParams();
  return <WorkshopPage kind="handle" source={handle} />;
}

function WorkshopPage({ kind, source }: { kind: PageKind; source: string }) {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorPreviewRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CanvasEngine | null>(null);
  const wsRef = useRef<WsClient | null>(null);
  const autoSaverRef = useRef<DraftAutoSaver | null>(null);
  const autoSaveCleanupRef = useRef<(() => void) | null>(null);
  const pointerStateRef = useRef<{ mode: 'idle' | 'pan' | 'tool'; x: number; y: number }>({
    mode: 'idle',
    x: 0,
    y: 0,
  });
  const currentRoomRef = useRef<string | null>(null);
  const spacePressedRef = useRef(false);
  const cursorSentAtRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cursorPreviewStateRef = useRef({ x: 0, y: 0, visible: false });
  const [engineReady, setEngineReady] = useState(false);
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState('');
  const [runtime, setRuntime] = useState<RuntimeSummary>({
    roomId: null,
    ownerHandle: null,
    mode: 'visit',
  });
  const [statusText, setStatusText] = useState('Loading room…');
  const [publishBusy, setPublishBusy] = useState(false);
  const [conflictState, setConflictState] = useState<ConflictState | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const authSnapshot = useVanillaStore(authStore, (state) => ({
    user: state.user,
    isAuthenticated: state.isAuthenticated,
    sessionLoading: state.sessionLoading,
  }));
  const roomSnapshot = useVanillaStore(roomStore, (state) => ({
    roomId: state.roomId,
    title: state.title,
    description: state.description,
    shapes: state.shapes,
    publishedVersionNo: state.publishedVersionNo,
    draftRevision: state.draftRevision,
  }));
  const selectedIds = useVanillaStore(selectionStore, (state) => state.selectedIds);
  const viewport = useVanillaStore(viewportStore, (state) => ({
    zoom: state.zoom,
    offsetX: state.offsetX,
    offsetY: state.offsetY,
  }));
  const toolSnapshot = useVanillaStore(toolStore, (state) => ({
    activeTool: state.activeTool,
    strokeWidth: state.strokeWidth,
  }));
  const activeTool = toolSnapshot.activeTool;
  const strokeWidth = toolSnapshot.strokeWidth;
  const visitors = useVanillaStore(presenceStore, (state) => state.visitors);
  const canvasShellStyle = useMemo(
    () => ({
      ...styles.canvasShell,
      background: 'var(--surface-secondary)',
    }),
    [],
  );

  const selectedTextShape = useMemo(() => {
    if (selectedIds.size !== 1) return null;
    const selectedId = Array.from(selectedIds)[0];
    const shape = roomSnapshot.shapes.find((item) => item.id === selectedId);
    return shape?.type === 'text' ? shape : null;
  }, [roomSnapshot.shapes, selectedIds]);
  const anchoredToast = useMemo(
    () => computeAnchoredToast(toast, roomSnapshot.shapes, engineRef.current),
    [roomSnapshot.shapes, toast, viewport.offsetX, viewport.offsetY, viewport.zoom],
  );

  const canvasStyle = useMemo(
    () => ({
      ...styles.canvas,
      cursor: runtime.mode === 'edit' && usesCustomCursor(activeTool)
        ? 'none'
        : activeTool === 'select'
          ? 'default'
          : 'crosshair',
    }),
    [activeTool, runtime.mode],
  );

  useEffect(() => {
    syncCursorPreview(
      cursorPreviewRef.current,
      cursorPreviewStateRef.current,
      activeTool,
      strokeWidth,
      viewport.zoom,
      runtime.mode,
    );
  }, [activeTool, strokeWidth, viewport.zoom, runtime.mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new CanvasEngine({
      canvas,
      getState: () => ({
        shapes: roomStore.getState().shapes,
        selectedIds: selectionStore.getState().selectedIds,
        visitorAvatars: buildVisitorAvatarSnapshot(),
      }),
    });

    engine.start();
    syncViewportFromEngine(engine);
    engineRef.current = engine;
    setEngineReady(true);

    const handleResize = () => {
      engine.resize();
      engine.invalidateStatic();
      syncViewportFromEngine(engine);
    };

    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(canvas);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      engine.destroy();
      engineRef.current = null;
      setEngineReady(false);
    };
  }, []);

  useEffect(() => {
    if (!engineReady) return;

    const engine = engineRef.current;
    if (!engine) return;

    let prevShapes = roomStore.getState().shapes;
    return roomStore.subscribe(() => {
      const nextShapes = roomStore.getState().shapes;
      if (nextShapes === prevShapes) return;
      prevShapes = nextShapes;

      if (selectionStore.getState().isDragging) {
        engine.invalidateStatic();
        return;
      }

      engine.loadShapes(nextShapes);
    });
  }, [engineReady]);

  useEffect(() => {
    if (!engineReady || authSnapshot.sessionLoading || !source) return;

    let cancelled = false;

    const teardownRealtime = () => {
      wsRef.current?.destroy();
      wsRef.current = null;
      autoSaverRef.current?.stop();
      autoSaverRef.current = null;
      if (autoSaveCleanupRef.current) {
        autoSaveCleanupRef.current();
        autoSaveCleanupRef.current = null;
      }
      presenceStore.getState().clear();
    };

    const setupRealtime = (roomId: string, mode: WorkspaceMode) => {
      wsRef.current?.destroy();
      presenceStore.getState().clear();

      if (!authSnapshot.isAuthenticated) return;

      const ws = createWsClient();
      currentRoomRef.current = roomId;
      ws.setVersionNo(roomStore.getState().publishedVersionNo);

      ws.on('hello.ack', () => {
        if (!currentRoomRef.current) return;
        ws.send({ type: 'room.join', roomId: currentRoomRef.current });
      });

      ws.on('room.joined', (msg) => {
        const snapshot = (msg.presenceSnapshot as Array<{
          userId: string;
          handle: string;
          displayName: string;
          avatarPngUrl: string | null;
        }>) ?? [];
        presenceStore.getState().setVisitors(snapshot);
      });

      ws.on('presence.joined', (msg) => {
        if (
          typeof msg.userId === 'string' &&
          typeof msg.handle === 'string' &&
          typeof msg.displayName === 'string'
        ) {
          presenceStore.getState().addVisitor({
            userId: msg.userId,
            handle: msg.handle,
            displayName: msg.displayName,
            avatarPngUrl:
              typeof msg.avatarPngUrl === 'string' || msg.avatarPngUrl === null
                ? msg.avatarPngUrl
                : null,
          });
        }
      });

      ws.on('presence.left', (msg) => {
        if (typeof msg.userId === 'string') {
          presenceStore.getState().removeVisitor(msg.userId);
        }
      });

      ws.on('cursor.batch', (msg) => {
        const cursors = Array.isArray(msg.cursors)
          ? msg.cursors.filter((cursor): cursor is { userId: string; handle: string; x: number; y: number } => {
              return (
                typeof cursor === 'object' &&
                cursor !== null &&
                typeof (cursor as Record<string, unknown>).userId === 'string' &&
                typeof (cursor as Record<string, unknown>).handle === 'string' &&
                typeof (cursor as Record<string, unknown>).x === 'number' &&
                typeof (cursor as Record<string, unknown>).y === 'number'
              );
            })
          : [];
        presenceStore.getState().updateCursors(cursors);
      });

      ws.connect();
      wsRef.current = ws;

      if (mode === 'edit') {
        const saver = new DraftAutoSaver({
          onSaving: () => setStatusText('Draft syncing…'),
          onSaved: (revision) => setStatusText(`Draft synced · r${revision}`),
          onConflict: (serverSnapshot, serverRevision) => {
            setStatusText(`Revision conflict · server r${serverRevision}`);
            setConflictState({ snapshot: serverSnapshot, revision: serverRevision });
          },
          onError: (message) => {
            setStatusText(`Draft failed · ${message}`);
            setToast({ kind: 'error', text: message });
          },
        });
        saver.start();
        autoSaverRef.current = saver;
        autoSaveCleanupRef.current = startAutoSave();
      }
    };

    const resetStores = () => {
      roomStore.getState().clear();
      presenceStore.getState().clear();
      selectionStore.getState().clearSelection();
      viewportStore.getState().reset();
      modeStore.getState().setOwner(false);
      undoRedo.clear();
    };

    const init = async () => {
      const engine = engineRef.current;
      if (!engine) return;

      teardownRealtime();
      resetStores();
      setConflictState(null);
      setLoadError('');
      setLoadStatus('loading');
      setStatusText(kind === 'handle' ? 'Loading published room…' : 'Loading workshop…');

      try {
        let resolvedRoomId = source;
        let nextMode: WorkspaceMode = 'visit';
        let ownerHandle: string | null = null;

        if (kind === 'handle') {
          const result = await loadRoomByHandle(source, engine.wiggle);
          resolvedRoomId = result.roomId;
          ownerHandle = source;
        } else if (authSnapshot.isAuthenticated) {
          try {
            await loadRoom(source, 'draft', engine.wiggle);
            nextMode = 'edit';
            ownerHandle = authSnapshot.user?.handle ?? null;
          } catch (error) {
            if (error instanceof ApiError && [401, 403].includes(error.status)) {
              await loadRoom(source, 'published', engine.wiggle);
            } else {
              throw error;
            }
          }
        } else {
          await loadRoom(source, 'published', engine.wiggle);
        }

        if (cancelled) return;

        modeStore.getState().setOwner(nextMode === 'edit');
        currentRoomRef.current = resolvedRoomId;
        engine.camera.reset();
        syncViewportFromEngine(engine);
        engine.loadShapes(roomStore.getState().shapes);
        setupRealtime(resolvedRoomId, nextMode);

        startTransition(() => {
          setRuntime({
            roomId: resolvedRoomId,
            ownerHandle,
            mode: nextMode,
          });
          setStatusText(nextMode === 'edit' ? 'Workshop ready' : 'Published room ready');
          setLoadStatus('ready');
        });
      } catch (error) {
        if (cancelled) return;
        startTransition(() => {
          setLoadStatus('error');
          setLoadError(error instanceof Error ? error.message : 'Failed to load room');
        });
      }
    };

    init();

    return () => {
      cancelled = true;
      teardownRealtime();
    };
  }, [
    authSnapshot.isAuthenticated,
    authSnapshot.sessionLoading,
    authSnapshot.user?.handle,
    engineReady,
    kind,
    source,
  ]);

  useEffect(() => {
    const ws = wsRef.current;
    if (!ws) return;
    ws.setVersionNo(roomSnapshot.publishedVersionNo);
  }, [roomSnapshot.publishedVersionNo]);

  useEffect(() => {
    if (runtime.mode !== 'visit' || loadStatus !== 'ready') return;

    const canvas = canvasRef.current;
    const engine = engineRef.current;
    if (!canvas || !engine) return;

    behaviorEngine.setGuestMode(true);
    const detach = behaviorEngine.attachToCanvas(
      canvas,
      (clientX, clientY) => engine.hitTestClient(clientX, clientY)?.id ?? null,
    );

    const handleShowText = (event: Event) => {
      const detail = (event as CustomEvent<{ text?: string; duration?: number; shapeId?: string }>).detail;
      if (!detail?.text) return;
      setToast(buildShapeToast(detail));
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), detail.duration ?? 3000);
    };

    const handleNavigate = (event: Event) => {
      const detail = (event as CustomEvent<{ targetRoomId?: string }>).detail;
      if (detail?.targetRoomId) {
        navigate(`/room/${detail.targetRoomId}`);
      }
    };

    window.addEventListener('mowo:showText', handleShowText);
    window.addEventListener('mowo:navigate', handleNavigate);

    return () => {
      detach();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      window.removeEventListener('mowo:showText', handleShowText);
      window.removeEventListener('mowo:navigate', handleNavigate);
    };
  }, [loadStatus, navigate, runtime.mode]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;

      if (event.code === 'Space') {
        spacePressedRef.current = true;
        event.preventDefault();
        return;
      }

      if (runtime.mode !== 'edit') return;

      const isMeta = event.metaKey || event.ctrlKey;
      const lowerKey = event.key.toLowerCase();

      if (isMeta && lowerKey === 'z') {
        event.preventDefault();
        if (event.shiftKey) undoRedo.redo();
        else undoRedo.undo();
        return;
      }

      if (isMeta && lowerKey === 'y') {
        event.preventDefault();
        undoRedo.redo();
        return;
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        const selected = Array.from(selectionStore.getState().selectedIds);
        if (selected.length === 0) return;
        event.preventDefault();
        for (const id of selected) {
          const shape = roomStore.getState().shapes.find((item) => item.id === id);
          if (shape) undoRedo.execute(new DeleteShapeCommand(shape));
        }
        selectionStore.getState().clearSelection();
        return;
      }

      const nextTool = TOOL_SHORTCUTS[lowerKey];
      if (nextTool) {
        event.preventDefault();
        toolStore.getState().setTool(nextTool);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        spacePressedRef.current = false;
      }
    };

    const onBlur = () => {
      spacePressedRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [runtime.mode]);

  const handlePublish = async () => {
    const canvas = canvasRef.current;
    if (!canvas || runtime.mode !== 'edit') return;

    setPublishBusy(true);
    setStatusText('Preparing publish…');

    try {
      if (autoSaverRef.current) {
        setStatusText('Syncing latest draft…');
        await autoSaverRef.current.flush();
      }
    } catch (error) {
      setPublishBusy(false);
      setStatusText('Publish failed · draft sync error');
      setToast({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Failed to sync latest draft',
      });
      return;
    }

    await executePublishFlow(canvas, {
      onGeneratingThumb: () => setStatusText('Rendering thumbnail…'),
      onUploading: () => setStatusText('Uploading thumbnail…'),
      onPublishing: () => setStatusText('Publishing room…'),
      onSuccess: (versionNo) => {
        setPublishBusy(false);
        setStatusText(`Published v${versionNo}`);
        setToast({ kind: 'info', text: `Published version ${versionNo}` });
      },
      onError: (message) => {
        setPublishBusy(false);
        setStatusText(`Publish failed · ${message}`);
        setToast({ kind: 'error', text: message });
      },
    });
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    const wantsPan = event.button === 1 || event.button === 2 || spacePressedRef.current;
    const point = engine.getCanvasPoint(event.clientX, event.clientY);
    pointerStateRef.current = {
      mode: wantsPan ? 'pan' : runtime.mode === 'edit' ? 'tool' : 'idle',
      x: event.clientX,
      y: event.clientY,
    };
    updateCursorPreview(
      cursorPreviewRef.current,
      cursorPreviewStateRef,
      point,
      !wantsPan,
      activeTool,
      strokeWidth,
      viewport.zoom,
      runtime.mode,
    );

    if (pointerStateRef.current.mode === 'tool') {
      const handler = getToolHandler(toolStore.getState().activeTool);
      handler?.onPointerDown(event.nativeEvent, engine);
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    const point = engine.getCanvasPoint(event.clientX, event.clientY);
    const pointerState = pointerStateRef.current;
    if (pointerState.mode === 'pan') {
      engine.camera.pan(event.clientX - pointerState.x, event.clientY - pointerState.y);
      engine.invalidateStatic();
      pointerStateRef.current = { ...pointerState, x: event.clientX, y: event.clientY };
      syncViewportFromEngine(engine);
    } else if (pointerState.mode === 'tool' && runtime.mode === 'edit') {
      const handler = getToolHandler(toolStore.getState().activeTool);
      handler?.onPointerMove(event.nativeEvent, engine);
    }

    updateCursorPreview(
      cursorPreviewRef.current,
      cursorPreviewStateRef,
      point,
      pointerState.mode !== 'pan',
      activeTool,
      strokeWidth,
      viewport.zoom,
      runtime.mode,
    );

    if (wsRef.current && Date.now() - cursorSentAtRef.current > 80) {
      const world = engine.getWorldPoint(event.clientX, event.clientY);
      wsRef.current.send({ type: 'cursor.update', x: world.x, y: world.y });
      cursorSentAtRef.current = Date.now();
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    if (pointerStateRef.current.mode === 'tool' && runtime.mode === 'edit') {
      const handler = getToolHandler(toolStore.getState().activeTool);
      handler?.onPointerUp(event.nativeEvent, engine);
    }

    pointerStateRef.current = { mode: 'idle', x: event.clientX, y: event.clientY };
    updateCursorPreview(
      cursorPreviewRef.current,
      cursorPreviewStateRef,
      engine.getCanvasPoint(event.clientX, event.clientY),
      true,
      activeTool,
      strokeWidth,
      viewport.zoom,
      runtime.mode,
    );
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handlePointerLeave = () => {
    updateCursorPreview(
      cursorPreviewRef.current,
      cursorPreviewStateRef,
      cursorPreviewStateRef.current,
      false,
      activeTool,
      strokeWidth,
      viewport.zoom,
      runtime.mode,
    );
  };

  const handleWheel = (event: ReactWheelEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    event.preventDefault();
    const factor = event.deltaY > 0 ? 0.92 : 1.08;
    const point = engine.getCanvasPoint(event.clientX, event.clientY);
    engine.camera.zoomAt(point.x, point.y, factor);
    engine.invalidateStatic();
    syncViewportFromEngine(engine);
  };

  const handleZoomSlider = (nextZoom: number) => {
    const engine = engineRef.current;
    if (!engine) return;

    const factor = nextZoom / engine.camera.zoom;
    if (!Number.isFinite(factor) || factor <= 0 || factor === 1) return;

    engine.camera.zoomAt(
      engine.camera.viewportWidth / 2,
      engine.camera.viewportHeight / 2,
      factor,
    );
    engine.invalidateStatic();
    syncViewportFromEngine(engine);
  };

  const ownerViewLink = runtime.ownerHandle ? `/u/${runtime.ownerHandle}` : null;
  const roomDescriptor =
    runtime.ownerHandle && kind === 'handle'
      ? `ROOM @${runtime.ownerHandle}`
      : roomSnapshot.roomId
        ? `ROOM ${roomSnapshot.roomId.slice(0, 8)}`
        : 'ROOM';

  return (
    <main style={styles.page}>
      <div style={styles.workspaceFrame}>
        <div style={styles.metaHeader}>
          <div style={styles.metaCard} className="sketchy-card">
            <div style={styles.figRow}>
              <span style={styles.figLabel}>
                {runtime.mode === 'edit' ? '[FIG-005] Workshop Mode' : '[FIG-005] Visitor Mode'}
              </span>
              <span style={styles.figLine} />
            </div>
            <h1 style={styles.roomTitle}>{roomSnapshot.title || 'Untitled Room'}</h1>
            <p style={styles.roomMeta}>
              {roomDescriptor} · {runtime.mode === 'edit' ? 'draft workspace' : 'published scene'}
            </p>
            {roomSnapshot.description ? (
              <p style={styles.roomDescription}>{roomSnapshot.description}</p>
            ) : null}
          </div>

          <div style={styles.actionCluster}>
            <div style={styles.statusPill}>{statusText}</div>
            {ownerViewLink ? (
              <Link to={ownerViewLink} style={styles.topAction}>
                公开视图
              </Link>
            ) : null}
            {authSnapshot.isAuthenticated ? (
              <Link to="/" style={styles.topActionMuted}>
                返回首页
              </Link>
            ) : null}
            {runtime.mode === 'edit' ? (
              <button
                type="button"
                onClick={handlePublish}
                disabled={publishBusy || loadStatus !== 'ready'}
                style={publishBusy ? styles.topActionDisabled : styles.topActionPrimary}
              >
                {publishBusy ? '发布中…' : '发布'}
              </button>
            ) : null}
          </div>
        </div>

        {conflictState ? (
          <div style={styles.conflictBanner}>
            <div>
              <strong>检测到草稿冲突</strong>
              <p style={styles.conflictText}>服务器已有更新。选择保留本地草稿或接受服务器版本。</p>
            </div>
            <div style={styles.conflictActions}>
              <button
                type="button"
                style={styles.conflictSecondary}
                onClick={() => {
                  acceptServerDraft(conflictState.snapshot, conflictState.revision);
                  setConflictState(null);
                  setStatusText(`Accepted server r${conflictState.revision}`);
                }}
              >
                接受服务器
              </button>
              <button
                type="button"
                style={styles.conflictPrimary}
                onClick={() => {
                  keepLocalDraft(conflictState.revision);
                  setConflictState(null);
                  setStatusText(`Keeping local draft · base r${conflictState.revision}`);
                }}
              >
                保留本地
              </button>
            </div>
          </div>
        ) : null}

        <div style={runtime.mode === 'edit' && loadStatus === 'ready' ? styles.editorBody : styles.viewerBody}>
          <div style={styles.canvasColumn}>
            <div style={canvasShellStyle}>
              <ErrorBoundary fallback={(error, reset) => <CanvasErrorFallback error={error} reset={reset} />}>
                <canvas
                  ref={canvasRef}
                  style={canvasStyle}
                  onContextMenu={(event) => event.preventDefault()}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onPointerLeave={handlePointerLeave}
                  onWheel={handleWheel}
                />
              </ErrorBoundary>

              <div ref={cursorPreviewRef} style={styles.cursorPreview} />

              <div style={styles.canvasBadge}>
                {runtime.mode === 'edit' ? 'WORKSHOP MODE' : 'PUBLIC ROOM'} · {roomDescriptor}
              </div>
              <div style={styles.coordTopLeft}>0,0</div>
              <div style={styles.coordTopRight}>
                zoom {viewport.zoom.toFixed(2)} · x {Math.round(viewport.offsetX)} · y {Math.round(viewport.offsetY)}
              </div>
              <div style={styles.zoomControl} className="sketchy-card">
                <div style={styles.zoomControlHeader}>
                  <span style={styles.zoomControlLabel}>Zoom</span>
                  <span style={styles.zoomControlValue}>{Math.round(viewport.zoom * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={500}
                  step={5}
                  value={Math.round(viewport.zoom * 100)}
                  onChange={(event) => handleZoomSlider(Number(event.target.value) / 100)}
                  style={styles.zoomSlider}
                />
              </div>

              {loadStatus === 'loading' ? (
                <div style={styles.overlayCard} className="sketchy-card">
                  <h2 style={styles.overlayTitle}>Loading workspace</h2>
                  <p style={styles.overlayText}>
                    {kind === 'handle' ? '正在载入公开房间和发布快照。' : '正在准备画布、房间数据与实时连接。'}
                  </p>
                </div>
              ) : null}

              {loadStatus === 'error' ? (
                <div style={styles.overlayCard} className="sketchy-card">
                  <h2 style={styles.overlayTitle}>Room unavailable</h2>
                  <p style={styles.overlayText}>{loadError}</p>
                  <div style={styles.overlayActions}>
                    {authSnapshot.isAuthenticated ? (
                      <Link to="/" style={styles.topActionPrimary}>
                        返回首页
                      </Link>
                    ) : (
                      <Link to="/login" style={styles.topActionPrimary}>
                        登录
                      </Link>
                    )}
                  </div>
                </div>
              ) : null}

              {loadStatus === 'ready' && roomSnapshot.shapes.length === 0 ? (
                <div style={styles.emptyHint}>
                  {runtime.mode === 'edit'
                    ? '从左下角工具栏开始画出第一笔。'
                    : '这个发布房间暂时还是空白。'}
                </div>
              ) : null}

              {anchoredToast ? <ToastBanner toast={anchoredToast} /> : null}
            </div>
          </div>

          {runtime.mode === 'edit' && loadStatus === 'ready' ? (
            <div style={styles.sidePanelColumn}>
              <BehaviorSidePanel />
            </div>
          ) : null}
        </div>
      </div>

      {runtime.mode === 'edit' && loadStatus === 'ready' ? <ToolBar /> : null}
      {loadStatus === 'ready' && authSnapshot.isAuthenticated ? (
        <PresenceBar style={runtime.mode === 'visit' ? styles.presenceBarPublic : styles.presenceBarEdit} />
      ) : null}
      {selectedTextShape && runtime.mode === 'edit' ? <TextShapeEditor shape={selectedTextShape} /> : null}
      <div style={styles.footerHint}>
        <span>当前工具 {activeTool}</span>
        <span>工具快捷键: V/P/R/E/T/X</span>
        <span>滚轮缩放</span>
        <span>空格或中键拖拽平移</span>
        {authSnapshot.isAuthenticated ? <span>{visitors.length} online</span> : null}
      </div>
    </main>
  );
}

function TextShapeEditor({ shape }: { shape: ShapeV1 }) {
  return (
    <div style={styles.textEditor} className="sketchy-card">
      <div style={styles.figRow}>
        <span style={styles.figLabel}>[FIG-006] Text Content</span>
        <span style={styles.figLine} />
      </div>
      <textarea
        value={shape.content ?? ''}
        onChange={(event) =>
          roomStore.getState().updateShape(shape.id, {
            content: event.target.value,
            size: {
              width: Math.max(220, Math.min(420, event.target.value.length * 11 + 48)),
              height: Math.max(56, Math.ceil(event.target.value.length / 20) * 32),
            },
          })
        }
        placeholder="输入文本图形内容…"
        style={styles.textArea}
      />
    </div>
  );
}

function ToastBanner({ toast }: { toast: ToastState }) {
  const style =
    toast.kind === 'error'
      ? styles.toastError
      : toast.x !== undefined && toast.y !== undefined
        ? {
            ...styles.toastBubble,
            left: toast.x,
            top: toast.y,
            transform: 'translate(-50%, -100%)',
          }
        : styles.toastInfo;

  return (
    <div style={style}>
      {toast.text}
    </div>
  );
}

function buildShapeToast(
  detail: { text?: string; shapeId?: string },
): ToastState {
  if (!detail.text) {
    return { kind: 'info', text: '' };
  }

  return {
    kind: 'info',
    text: detail.text,
    shapeId: detail.shapeId,
  };
}

function computeAnchoredToast(
  toast: ToastState | null,
  shapes: ShapeV1[],
  engine: CanvasEngine | null,
): ToastState | null {
  if (!toast || toast.kind === 'error' || !toast.shapeId || !engine) {
    return toast;
  }

  const shape = shapes.find((item) => item.id === toast.shapeId);
  if (!shape) {
    return toast;
  }

  const screen = engine.camera.worldToScreen(
    shape.position.x + shape.size.width / 2,
    shape.position.y,
  );
  const clearance = Math.max(84, Math.min(148, shape.size.height * engine.camera.zoom * 0.55 + 84));

  return {
    ...toast,
    x: screen.x,
    y: screen.y - clearance,
  };
}

function buildVisitorAvatarSnapshot() {
  const presence = presenceStore.getState();
  const currentUserId = authStore.getState().user?.id ?? null;
  const visitorsById = new Map(presence.visitors.map((visitor) => [visitor.userId, visitor]));

  return Array.from(presence.cursors.values())
    .map((cursor) => {
      if (cursor.userId === currentUserId) return null;
      const visitor = visitorsById.get(cursor.userId);
      if (!visitor) return null;
      return {
        userId: cursor.userId,
        x: cursor.x,
        y: cursor.y,
        handle: cursor.handle,
        bitmap: null,
      };
    })
    .filter((visitor): visitor is { userId: string; x: number; y: number; handle: string; bitmap: null } => visitor !== null);
}

function syncViewportFromEngine(engine: CanvasEngine) {
  viewportStore.getState().setViewport({
    zoom: engine.camera.zoom,
    offsetX: engine.camera.offsetX,
    offsetY: engine.camera.offsetY,
  });
}

function usesCustomCursor(activeTool: ToolType) {
  return activeTool === 'pencil' || activeTool === 'eraser';
}

function getCursorPreviewSize(activeTool: ToolType, strokeWidth: number, zoom: number) {
  const base = Math.max(10, strokeWidth * Math.max(zoom, 1));
  return activeTool === 'eraser' ? Math.max(18, base * 2) : base;
}

function syncCursorPreview(
  node: HTMLDivElement | null,
  pointer: { x: number; y: number; visible: boolean },
  activeTool: ToolType,
  strokeWidth: number,
  zoom: number,
  mode: WorkspaceMode,
) {
  if (!node) return;

  const visible = mode === 'edit' && pointer.visible && usesCustomCursor(activeTool);
  const size = getCursorPreviewSize(activeTool, strokeWidth, zoom);
  node.style.opacity = visible ? '1' : '0';
  node.style.width = `${size}px`;
  node.style.height = `${size}px`;
  node.style.transform = `translate(${pointer.x}px, ${pointer.y}px) translate(-50%, -50%)`;
  node.style.borderColor = activeTool === 'eraser' ? '#DC2626' : 'var(--blueprint)';
  node.style.background =
    activeTool === 'eraser' ? 'rgba(220, 38, 38, 0.12)' : 'rgba(37, 99, 235, 0.08)';
}

function updateCursorPreview(
  node: HTMLDivElement | null,
  pointerRef: MutableRefObject<{ x: number; y: number; visible: boolean }>,
  point: { x: number; y: number },
  visible: boolean,
  activeTool: ToolType,
  strokeWidth: number,
  zoom: number,
  mode: WorkspaceMode,
) {
  pointerRef.current = { x: point.x, y: point.y, visible };
  syncCursorPreview(node, pointerRef.current, activeTool, strokeWidth, zoom, mode);
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable ||
    target.closest('input, textarea, [contenteditable="true"]') !== null
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background:
      'linear-gradient(180deg, rgba(250,248,244,0.96), rgba(245,240,232,1))',
  },
  workspaceFrame: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-4)',
    padding: 'var(--space-4)',
  },
  editorBody: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    gap: 'var(--space-4)',
    alignItems: 'stretch',
  },
  viewerBody: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  canvasColumn: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    display: 'flex',
  },
  sidePanelColumn: {
    width: 280,
    flexShrink: 0,
    minHeight: 0,
    display: 'flex',
  },
  metaHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 'var(--space-4)',
    flexWrap: 'wrap',
  },
  metaCard: {
    minWidth: 280,
    maxWidth: 560,
    padding: 'var(--space-4) var(--space-5)',
    background: 'rgba(255,255,255,0.92)',
    border: '1px solid var(--blueprint-line)',
    boxShadow: 'var(--shadow-blueprint)',
  },
  figRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    marginBottom: 'var(--space-2)',
  },
  figLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: 'var(--blueprint)',
    whiteSpace: 'nowrap',
  },
  figLine: {
    flex: 1,
    height: 1,
    background: 'var(--blueprint-line-strong)',
  },
  roomTitle: {
    margin: 0,
    fontSize: 'clamp(2rem, 3vw, 3rem)',
    lineHeight: 1,
  },
  roomMeta: {
    marginTop: 'var(--space-2)',
    color: 'var(--blueprint)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  roomDescription: {
    marginTop: 'var(--space-2)',
    color: 'var(--text-secondary)',
    maxWidth: 520,
  },
  actionCluster: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 'var(--space-3)',
    flexWrap: 'wrap',
  },
  statusPill: {
    padding: '8px 12px',
    borderRadius: 'var(--radius-full)',
    background: 'rgba(255,255,255,0.9)',
    border: '1px solid var(--surface-deep)',
    color: 'var(--text-secondary)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
  },
  topAction: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    padding: '0 16px',
    borderRadius: 'var(--radius-full)',
    border: '1px solid var(--blueprint-line)',
    background: 'var(--blueprint-tint)',
    color: 'var(--blueprint)',
    textDecoration: 'none',
    fontFamily: 'var(--font-ui)',
    fontWeight: 700,
  },
  topActionMuted: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    padding: '0 16px',
    borderRadius: 'var(--radius-full)',
    border: '1px solid var(--surface-deep)',
    background: 'rgba(255,255,255,0.88)',
    color: 'var(--text-secondary)',
    textDecoration: 'none',
    fontFamily: 'var(--font-ui)',
    fontWeight: 600,
  },
  topActionPrimary: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    padding: '0 18px',
    borderRadius: 'var(--radius-full)',
    border: 'none',
    background: 'var(--btn-fill)',
    color: 'var(--text-inverse)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 700,
    cursor: 'pointer',
    textDecoration: 'none',
  },
  topActionDisabled: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    padding: '0 18px',
    borderRadius: 'var(--radius-full)',
    border: 'none',
    background: 'var(--surface-deep)',
    color: 'var(--text-tertiary)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 700,
    cursor: 'not-allowed',
  },
  conflictBanner: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 'var(--space-4)',
    padding: 'var(--space-4)',
    borderRadius: 'var(--radius-xl)',
    border: '1px solid var(--warning)',
    background: 'rgba(245, 158, 11, 0.08)',
    color: 'var(--text-primary)',
    flexWrap: 'wrap',
  },
  conflictText: {
    marginTop: 'var(--space-1)',
    color: 'var(--text-secondary)',
  },
  conflictActions: {
    display: 'flex',
    gap: 'var(--space-2)',
    alignItems: 'center',
  },
  conflictPrimary: {
    padding: '10px 14px',
    borderRadius: 'var(--radius-full)',
    border: 'none',
    background: 'var(--btn-fill)',
    color: 'var(--text-inverse)',
    cursor: 'pointer',
    fontFamily: 'var(--font-ui)',
    fontWeight: 700,
  },
  conflictSecondary: {
    padding: '10px 14px',
    borderRadius: 'var(--radius-full)',
    border: '1px solid var(--surface-deep)',
    background: 'rgba(255,255,255,0.9)',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    fontFamily: 'var(--font-ui)',
    fontWeight: 700,
  },
  presenceBarPublic: {
    top: 'calc(var(--space-4) + 56px)',
  },
  presenceBarEdit: {
    top: 'calc(var(--space-4) + 64px)',
  },
  canvasShell: {
    position: 'relative',
    flex: 1,
    minHeight: '68vh',
    borderRadius: 'var(--radius-2xl)',
    border: '1.5px solid var(--surface-deep)',
    overflow: 'hidden',
    boxShadow: 'var(--shadow-card)',
  },
  canvas: {
    width: '100%',
    height: '100%',
    display: 'block',
    touchAction: 'none',
    cursor: 'crosshair',
  },
  cursorPreview: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 12,
    height: 12,
    borderRadius: '999px',
    border: '1.5px solid var(--blueprint)',
    background: 'rgba(37, 99, 235, 0.08)',
    pointerEvents: 'none',
    zIndex: 'var(--z-annotations)',
    opacity: 0,
    transition: 'opacity 80ms ease-out, width 80ms ease-out, height 80ms ease-out',
    boxShadow: '0 0 0 1px rgba(255,255,255,0.75)',
  },
  canvasBadge: {
    position: 'absolute',
    top: 'var(--space-4)',
    left: 'var(--space-4)',
    zIndex: 'var(--z-annotations)',
    padding: '5px 10px',
    borderRadius: 'var(--radius-sm)',
    border: '1px solid var(--blueprint-line)',
    background: 'rgba(255,255,255,0.92)',
    color: 'var(--blueprint)',
    fontFamily: 'var(--font-mono)',
    fontSize: '10px',
    letterSpacing: '0.08em',
  },
  coordTopLeft: {
    position: 'absolute',
    top: 'var(--space-4)',
    right: 'calc(var(--space-4) + 160px)',
    zIndex: 'var(--z-annotations)',
    color: 'var(--blueprint-light)',
    fontFamily: 'var(--font-mono)',
    fontSize: '10px',
  },
  coordTopRight: {
    position: 'absolute',
    top: 'var(--space-4)',
    right: 'var(--space-4)',
    zIndex: 'var(--z-annotations)',
    color: 'var(--blueprint)',
    fontFamily: 'var(--font-mono)',
    fontSize: '10px',
    background: 'rgba(255,255,255,0.9)',
    padding: '4px 8px',
    borderRadius: 'var(--radius-sm)',
    border: '1px solid var(--blueprint-line)',
  },
  zoomControl: {
    position: 'absolute',
    right: 'var(--space-4)',
    bottom: 'var(--space-4)',
    zIndex: 'var(--z-annotations)',
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-2)',
    width: 180,
    padding: '10px 12px',
    background: 'rgba(255,255,255,0.94)',
    border: '1px solid var(--blueprint-line)',
    boxShadow: 'var(--shadow-blueprint)',
  },
  zoomControlHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--space-2)',
  },
  zoomControlLabel: {
    color: 'var(--blueprint)',
    fontFamily: 'var(--font-mono)',
    fontSize: '10px',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  zoomControlValue: {
    color: 'var(--text-primary)',
    fontFamily: 'var(--font-mono)',
    fontSize: '10px',
  },
  zoomSlider: {
    width: '100%',
    accentColor: 'var(--blueprint)',
  },
  overlayCard: {
    position: 'absolute',
    inset: '50% auto auto 50%',
    transform: 'translate(-50%, -50%)',
    width: 'min(420px, calc(100% - 32px))',
    padding: 'var(--space-6)',
    background: 'rgba(255,255,255,0.96)',
    border: '1px solid var(--blueprint-line)',
    textAlign: 'center',
    zIndex: 'var(--z-annotations)',
    boxShadow: 'var(--shadow-blueprint)',
  },
  overlayTitle: {
    marginBottom: 'var(--space-2)',
    fontSize: 'var(--text-2xl)',
  },
  overlayText: {
    color: 'var(--text-secondary)',
    lineHeight: 1.7,
  },
  overlayActions: {
    marginTop: 'var(--space-4)',
    display: 'flex',
    justifyContent: 'center',
  },
  emptyHint: {
    position: 'absolute',
    bottom: 'var(--space-4)',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '10px 14px',
    borderRadius: 'var(--radius-full)',
    background: 'rgba(255,255,255,0.88)',
    border: '1px solid var(--surface-deep)',
    color: 'var(--text-secondary)',
    fontFamily: 'var(--font-ui)',
    zIndex: 'var(--z-annotations)',
  },
  textEditor: {
    position: 'fixed',
    right: 304,
    bottom: 'var(--space-4)',
    width: 280,
    padding: 'var(--space-4)',
    background: 'rgba(255,255,255,0.94)',
    border: '1px solid var(--blueprint-line)',
    boxShadow: 'var(--shadow-blueprint)',
    zIndex: 'var(--z-panel)',
  },
  textArea: {
    width: '100%',
    minHeight: 112,
    resize: 'vertical',
    borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--surface-deep)',
    padding: 'var(--space-3)',
    background: 'var(--surface-secondary)',
    fontFamily: 'var(--font-body)',
    lineHeight: 1.6,
  },
  toastInfo: {
    position: 'fixed',
    left: '50%',
    bottom: 'var(--space-4)',
    transform: 'translateX(-50%)',
    padding: '10px 16px',
    borderRadius: 'var(--radius-full)',
    background: 'rgba(255,255,255,0.94)',
    color: 'var(--blueprint)',
    border: '1px solid var(--blueprint-line)',
    boxShadow: 'var(--shadow-blueprint)',
    fontFamily: 'var(--font-ui)',
    zIndex: 'var(--z-toast)',
  },
  toastBubble: {
    position: 'absolute',
    maxWidth: 280,
    padding: '10px 16px',
    borderRadius: 'var(--radius-xl)',
    background: 'rgba(255,255,255,0.96)',
    color: 'var(--blueprint)',
    border: '1px solid var(--blueprint-line)',
    boxShadow: 'var(--shadow-blueprint)',
    fontFamily: 'var(--font-ui)',
    zIndex: 'var(--z-toast)',
    pointerEvents: 'none',
  },
  toastError: {
    position: 'fixed',
    left: '50%',
    bottom: 'var(--space-4)',
    transform: 'translateX(-50%)',
    padding: '10px 16px',
    borderRadius: 'var(--radius-full)',
    background: 'rgba(239, 68, 68, 0.96)',
    color: '#fff',
    fontFamily: 'var(--font-ui)',
    zIndex: 'var(--z-toast)',
  },
  footerHint: {
    display: 'flex',
    justifyContent: 'center',
    gap: 'var(--space-4)',
    padding: 'var(--space-3) var(--space-4)',
    color: 'var(--text-tertiary)',
    fontFamily: 'var(--font-mono)',
    fontSize: '10px',
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    flexWrap: 'wrap',
  },
};
