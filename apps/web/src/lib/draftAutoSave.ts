import { roomStore } from '../store/roomStore';
import { saveDraft, ApiError } from '../lib/api';
import { saveDraftToCache, clearDraftCache } from '../engine/draftCache';
import type { ShapeV1, BehaviorV1, PortalV1, AssetRefV1 } from '@mowo/common';

const DEBOUNCE_MS = 5000;

export interface DraftSaveCallbacks {
  onSaving: () => void;
  onSaved: (revision: number) => void;
  onConflict: (serverSnapshot: unknown, serverRevision: number) => void;
  onError: (msg: string) => void;
}

/**
 * Debounced draft auto-save.
 * Calls PUT /draft every 5s after last change to shapes, behaviors, or portals.
 * On 409 conflict, invokes onConflict for UI to show diff.
 */
export class DraftAutoSaver {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private saving = false;
  private unsubscribe: (() => void) | null = null;

  constructor(private callbacks: DraftSaveCallbacks) {}

  /** Start watching store for changes (shapes, behaviors, portals) */
  start(): void {
    let prev = snapshotKey(roomStore.getState());
    this.unsubscribe = roomStore.subscribe(() => {
      const state = roomStore.getState();
      if (!state.roomId) return;
      const current = snapshotKey(state);
      if (current !== prev) {
        prev = current;
        this.scheduleSave();
      }
    });
  }

  /** Stop watching */
  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    if (this.unsubscribe) this.unsubscribe();
    this.timer = null;
    this.unsubscribe = null;
  }

  /** Force an immediate save (e.g. before navigating away) */
  async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    await this.doSave();
  }

  private scheduleSave(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.doSave(), DEBOUNCE_MS);
  }

  private async doSave(): Promise<void> {
    if (this.saving) return;
    this.saving = true;

    const { roomId, draftRevision, shapes, behaviors, portals, assetRefs } = roomStore.getState();
    if (!roomId) {
      this.saving = false;
      return;
    }

    const snapshot = {
      schemaVersion: 1,
      bounds: { width: 4000, height: 4000 },
      shapes,
      behaviors,
      portals,
      assetRefs,
    };

    this.callbacks.onSaving();

    try {
      const result = await saveDraft(roomId, draftRevision, snapshot);
      roomStore.getState().setRoom({ draftRevision: result.revision });
      await clearDraftCache(roomId);
      this.callbacks.onSaved(result.revision);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const body = err.body as { currentRevision?: number; serverSnapshot?: unknown };
        await saveDraftToCache();
        this.callbacks.onConflict(body.serverSnapshot, body.currentRevision ?? 0);
      } else {
        await saveDraftToCache();
        this.callbacks.onError(err instanceof Error ? err.message : 'Save failed');
      }
    } finally {
      this.saving = false;
    }
  }
}

/** Accept server version (discard local changes) */
export function acceptServerDraft(serverSnapshot: unknown, serverRevision: number): void {
  const snapshot = serverSnapshot as { shapes?: ShapeV1[]; behaviors?: BehaviorV1[]; portals?: PortalV1[]; assetRefs?: AssetRefV1[] };
  roomStore.getState().setRoom({
    shapes: snapshot.shapes ?? [],
    behaviors: snapshot.behaviors ?? [],
    portals: snapshot.portals ?? [],
    assetRefs: snapshot.assetRefs ?? [],
    draftRevision: serverRevision,
  });
}

/** Keep local version — update baseRevision to server's so next save can succeed */
export function keepLocalDraft(serverRevision: number): void {
  roomStore.getState().setRoom({ draftRevision: serverRevision });
}

/** Reference identity fingerprint for change detection */
function snapshotKey(state: { shapes: unknown; behaviors: unknown; portals: unknown; assetRefs: unknown }): string {
  // Use object identity — Zustand replaces arrays on mutation
  return `${(state.shapes as unknown[]).length}:${(state.behaviors as unknown[]).length}:${(state.portals as unknown[]).length}:${(state.assetRefs as unknown[]).length}:${Object.keys(state.shapes as object).join(',')}`;
}
