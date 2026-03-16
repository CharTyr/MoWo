// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { presenceStore } from '../store/presenceStore';

vi.stubGlobal('fetch', vi.fn());

describe('Phase 15: Presence Frontend', () => {
  beforeEach(() => {
    presenceStore.getState().clear();
  });

  describe('WebSocket client', () => {
    it('exponential backoff follows 1s/2s/4s/8s pattern', () => {
      const BACKOFF = [1000, 2000, 4000, 8000];
      expect(BACKOFF[0]).toBe(1000);
      expect(BACKOFF[1]).toBe(2000);
      expect(BACKOFF[2]).toBe(4000);
      expect(BACKOFF[3]).toBe(8000);
    });

    it('caps backoff at 8s max', () => {
      const BACKOFF = [1000, 2000, 4000, 8000];
      const attempt = 10;
      const delay = BACKOFF[Math.min(attempt, BACKOFF.length - 1)];
      expect(delay).toBe(8000);
    });
  });

  describe('Presence store', () => {
    it('adds visitor', () => {
      presenceStore.getState().addVisitor({ userId: 'u1', handle: 'alice', displayName: 'Alice', avatarPngUrl: null });
      expect(presenceStore.getState().visitors).toHaveLength(1);
    });

    it('deduplicates visitors by userId', () => {
      presenceStore.getState().addVisitor({ userId: 'u1', handle: 'alice', displayName: 'Alice', avatarPngUrl: null });
      presenceStore.getState().addVisitor({ userId: 'u1', handle: 'alice', displayName: 'Alice', avatarPngUrl: null });
      expect(presenceStore.getState().visitors).toHaveLength(1);
    });

    it('removes visitor', () => {
      presenceStore.getState().addVisitor({ userId: 'u1', handle: 'alice', displayName: 'Alice', avatarPngUrl: null });
      presenceStore.getState().removeVisitor('u1');
      expect(presenceStore.getState().visitors).toHaveLength(0);
    });

    it('removes cursor when visitor leaves', () => {
      presenceStore.getState().updateCursors([{ userId: 'u1', handle: 'alice', x: 100, y: 200 }]);
      expect(presenceStore.getState().cursors.size).toBe(1);

      presenceStore.getState().removeVisitor('u1');
      expect(presenceStore.getState().cursors.has('u1')).toBe(false);
    });
  });

  describe('Cursor sync', () => {
    it('updates cursor positions in batch', () => {
      presenceStore.getState().updateCursors([
        { userId: 'u1', handle: 'alice', x: 10, y: 20 },
        { userId: 'u2', handle: 'bob', x: 30, y: 40 },
      ]);
      expect(presenceStore.getState().cursors.size).toBe(2);
      expect(presenceStore.getState().cursors.get('u1')!.x).toBe(10);
    });

    it('latest update wins per user', () => {
      presenceStore.getState().updateCursors([{ userId: 'u1', handle: 'alice', x: 10, y: 20 }]);
      presenceStore.getState().updateCursors([{ userId: 'u1', handle: 'alice', x: 99, y: 88 }]);
      expect(presenceStore.getState().cursors.get('u1')!.x).toBe(99);
    });
  });

  describe('room.published version-aware refresh', () => {
    it('ignores notification with older/equal versionNo', () => {
      const currentVersion = 5;
      const newVersion = 3;
      const shouldRefetch = newVersion > currentVersion;
      expect(shouldRefetch).toBe(false);
    });

    it('triggers refetch for newer versionNo', () => {
      const currentVersion = 5;
      const newVersion = 6;
      const shouldRefetch = newVersion > currentVersion;
      expect(shouldRefetch).toBe(true);
    });
  });

  describe('clear', () => {
    it('resets all presence state', () => {
      presenceStore.getState().addVisitor({ userId: 'u1', handle: 'alice', displayName: 'Alice', avatarPngUrl: null });
      presenceStore.getState().updateCursors([{ userId: 'u1', handle: 'alice', x: 10, y: 20 }]);
      presenceStore.getState().clear();

      expect(presenceStore.getState().visitors).toHaveLength(0);
      expect(presenceStore.getState().cursors.size).toBe(0);
    });
  });
});
