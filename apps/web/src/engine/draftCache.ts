import { get, set, del } from 'idb-keyval';
import { roomStore } from '../store/roomStore';

const CACHE_KEY_PREFIX = 'mowo_draft_';
const AUTO_SAVE_INTERVAL = 3000;

interface CachedDraft {
  roomId: string;
  shapes: unknown[];
  behaviors: unknown[];
  portals: unknown[];
  draftRevision: number;
  savedAt: number;
}

function cacheKey(roomId: string): string {
  return `${CACHE_KEY_PREFIX}${roomId}`;
}

/** Save current draft to IndexedDB */
export async function saveDraftToCache(): Promise<void> {
  const state = roomStore.getState();
  if (!state.roomId) return;

  const draft: CachedDraft = {
    roomId: state.roomId,
    shapes: state.shapes,
    behaviors: state.behaviors,
    portals: state.portals,
    draftRevision: state.draftRevision,
    savedAt: Date.now(),
  };

  await set(cacheKey(state.roomId), draft);
}

/** Load cached draft from IndexedDB (returns null if none or stale) */
export async function loadDraftFromCache(roomId: string, serverRevision: number): Promise<CachedDraft | null> {
  const cached = await get<CachedDraft>(cacheKey(roomId));
  if (!cached) return null;

  // If server has a newer revision, discard the cache
  if (cached.draftRevision < serverRevision) {
    await del(cacheKey(roomId));
    return null;
  }

  return cached;
}

/** Clear cached draft after successful server save */
export async function clearDraftCache(roomId: string): Promise<void> {
  await del(cacheKey(roomId));
}

/** Start auto-save interval (returns cleanup function) */
export function startAutoSave(): () => void {
  const timer = setInterval(saveDraftToCache, AUTO_SAVE_INTERVAL);
  return () => clearInterval(timer);
}
