import type { ShapeV1, BehaviorV1, PortalV1, AssetRefV1 } from '@mowo/common';
import { roomStore } from '../store/roomStore';
import { WiggleSystem } from '../engine/WiggleSystem';
import { fetchRoom, fetchRoomByHandle } from '../lib/api';
import { loadDraftFromCache } from '../engine/draftCache';

type Snapshot = { shapes?: ShapeV1[]; behaviors?: BehaviorV1[]; portals?: PortalV1[]; assetRefs?: AssetRefV1[] } | null;

/**
 * Load a room into the RoomStore and regenerate wiggle frames.
 * Checks IndexedDB cache first; falls back to server fetch.
 */
export async function loadRoom(
  roomId: string,
  view: 'published' | 'draft',
  wiggle: WiggleSystem,
): Promise<void> {
  const data = await fetchRoom(roomId, view);
  const room = data.room as Record<string, unknown>;
  const snapshot = room.snapshot as Snapshot;

  const shapes = snapshot?.shapes ?? [];
  const behaviors = snapshot?.behaviors ?? [];
  const portals = snapshot?.portals ?? [];
  const assetRefs = snapshot?.assetRefs ?? [];

  // Check IndexedDB for a newer cached draft
  if (view === 'draft') {
    const serverRevision = (room.draftRevision as number) ?? 0;
    const cached = await loadDraftFromCache(roomId, serverRevision);
    if (cached) {
      roomStore.getState().setRoom({
        roomId,
        title: (room.title as string) ?? '',
        draftRevision: cached.draftRevision,
        shapes: cached.shapes as ShapeV1[],
        behaviors: cached.behaviors as BehaviorV1[],
        portals: cached.portals as PortalV1[],
      });
      wiggle.rebuildAll(cached.shapes as ShapeV1[]);
      return;
    }
  }

  roomStore.getState().setRoom({
    roomId,
    title: (room.title as string) ?? '',
    description: (room.description as string) ?? '',
    backgroundColor: (room.backgroundColor as string) ?? '#ffffff',
    isPublic: (room.isPublic as boolean) ?? true,
    guestInteractionsEnabled: (room.guestInteractionsEnabled as boolean) ?? true,
    draftRevision: (room.draftRevision as number) ?? 0,
    publishedVersionNo: (room.publishedVersionNo as number) ?? 0,
    shapes,
    behaviors,
    portals,
    assetRefs,
  });

  wiggle.rebuildAll(shapes);
}

/**
 * Load a room by user handle (published view).
 */
export async function loadRoomByHandle(
  handle: string,
  wiggle: WiggleSystem,
): Promise<{ roomId: string; ownerId: string }> {
  const data = await fetchRoomByHandle(handle);
  const room = data.room as Record<string, unknown>;
  const snapshot = room.snapshot as Snapshot;

  const shapes = snapshot?.shapes ?? [];
  const behaviors = snapshot?.behaviors ?? [];
  const portals = snapshot?.portals ?? [];
  const assetRefs = snapshot?.assetRefs ?? [];

  roomStore.getState().setRoom({
    roomId: room.id as string,
    title: (room.title as string) ?? '',
    description: (room.description as string) ?? '',
    backgroundColor: (room.backgroundColor as string) ?? '#ffffff',
    isPublic: true,
    publishedVersionNo: (room.publishedVersionNo as number) ?? 0,
    shapes,
    behaviors,
    portals,
    assetRefs,
  });

  wiggle.rebuildAll(shapes);
  return {
    roomId: room.id as string,
    ownerId: (data.owner as { id: string }).id,
  };
}
