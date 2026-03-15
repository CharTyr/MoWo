import { roomStore } from '../store/roomStore';
import { viewportStore } from '../store/viewportStore';
import { fetchRoom } from '../lib/api';
import type { ShapeV1, BehaviorV1, PortalV1, AssetRefV1 } from '@mowo/common';

/** Cached preload data for portal targets */
const preloadCache = new Map<string, { snapshot: unknown; fetchedAt: number }>();
const PRELOAD_TTL = 60_000;

/** Prefetch a portal target room (metadata + snapshot) */
export async function preloadPortalTarget(targetRoomId: string): Promise<void> {
  const cached = preloadCache.get(targetRoomId);
  if (cached && Date.now() - cached.fetchedAt < PRELOAD_TTL) return;

  try {
    const data = await fetchRoom(targetRoomId, 'published');
    preloadCache.set(targetRoomId, { snapshot: data.room, fetchedAt: Date.now() });
  } catch {
    // Silently fail preload
  }
}

export interface PortalTransitionCallbacks {
  /** Called to show zoom-in animation overlay */
  onZoomIn: () => void;
  /** Called to show loading spinner (if fetch >500ms) */
  onShowSpinner: () => void;
  /** Called to fade out overlay */
  onFadeOut: () => void;
  /** Called on error */
  onError: (msg: string) => void;
  /** Called to rebuild wiggle frames after state replace */
  onRoomLoaded: (shapes: ShapeV1[]) => void;
}

/**
 * Execute portal transition:
 * 1. Zoom-in animation (300ms)
 * 2. Show spinner if fetch takes >500ms
 * 3. Fetch target room
 * 4. Replace RoomStore state
 * 5. Fade-out (200ms)
 */
export async function portalTransition(
  targetRoomId: string,
  cb: PortalTransitionCallbacks,
): Promise<void> {
  // 1. Zoom-in animation
  cb.onZoomIn();
  await delay(300);

  // 2. Start fetch, show spinner if slow
  const spinnerTimer = setTimeout(() => cb.onShowSpinner(), 500);

  try {
    // Check preload cache first
    let room: Record<string, unknown>;
    const cached = preloadCache.get(targetRoomId);
    if (cached && Date.now() - cached.fetchedAt < PRELOAD_TTL) {
      room = cached.snapshot as Record<string, unknown>;
    } else {
      const data = await fetchRoom(targetRoomId, 'published');
      room = data.room as Record<string, unknown>;
    }

    clearTimeout(spinnerTimer);

    // 3. Parse snapshot
    const snapshot = room.snapshot as { shapes?: ShapeV1[]; behaviors?: BehaviorV1[]; portals?: PortalV1[]; assetRefs?: AssetRefV1[] } | null;
    const shapes = snapshot?.shapes ?? [];
    const behaviors = snapshot?.behaviors ?? [];
    const portals = snapshot?.portals ?? [];
    const assetRefs = snapshot?.assetRefs ?? [];

    // 4. Atomic state replacement
    roomStore.getState().setRoom({
      roomId: room.id as string,
      title: (room.title as string) ?? '',
      description: (room.description as string) ?? '',
      backgroundColor: (room.backgroundColor as string) ?? '#ffffff',
      publishedVersionNo: (room.publishedVersionNo as number) ?? 0,
      shapes,
      behaviors,
      portals,
      assetRefs,
    });

    // Reset camera
    viewportStore.getState().reset();

    // Rebuild wiggle frames
    cb.onRoomLoaded(shapes);

    // 5. Fade-out
    cb.onFadeOut();
    await delay(200);
  } catch (err) {
    clearTimeout(spinnerTimer);
    cb.onError(err instanceof Error ? err.message : 'Failed to load room');
  }
}

/**
 * Start speculative preload when hovering a portal shape for >500ms.
 * Returns a cancel function.
 */
export function startPortalPreload(targetRoomId: string): () => void {
  const timer = setTimeout(() => preloadPortalTarget(targetRoomId), 500);
  return () => clearTimeout(timer);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
