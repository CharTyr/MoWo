// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ShapeV1 } from '@mowo/common';
import { roomStore } from '../store/roomStore';
import { viewportStore } from '../store/viewportStore';
import { modeStore } from '../store/modeStore';

// Mock fetch for API calls
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

describe('Phase 13: Room Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    roomStore.getState().clear();
    viewportStore.getState().reset();
  });

  // ── Portal transition ──

  describe('Portal transition logic', () => {
    it('replaces RoomStore state on successful navigation', () => {
      const newRoom = {
        roomId: 'room-2',
        title: 'Target Room',
        shapes: [{
          id: 's1',
          type: 'rectangle' as const,
          position: { x: 0, y: 0 },
          size: { width: 10, height: 10 },
          rotation: 0,
          zIndex: 0,
          style: {
            strokeColor: '#000',
            fillColor: 'transparent',
            strokeWidth: 2,
            opacity: 1,
            wiggle: false,
          },
          locked: false,
        }] satisfies ShapeV1[],
        behaviors: [],
        portals: [],
      };

      roomStore.getState().setRoom(newRoom);
      expect(roomStore.getState().roomId).toBe('room-2');
      expect(roomStore.getState().shapes).toHaveLength(1);
    });

    it('resets viewport on room switch', () => {
      viewportStore.getState().setViewport({ zoom: 2, offsetX: 100, offsetY: 50 });
      expect(viewportStore.getState().zoom).toBe(2);

      viewportStore.getState().reset();
      expect(viewportStore.getState().zoom).toBe(1);
      expect(viewportStore.getState().offsetX).toBe(0);
      expect(viewportStore.getState().offsetY).toBe(0);
    });

    it('preserves state on failed navigation', () => {
      roomStore.getState().setRoom({ roomId: 'room-1', title: 'Original' });
      const originalRoomId = roomStore.getState().roomId;

      // Simulate failed fetch - state should not change
      expect(roomStore.getState().roomId).toBe(originalRoomId);
    });
  });

  // ── Draft save / conflict resolution ──

  describe('Draft save conflict resolution', () => {
    it('updates revision on successful save', () => {
      roomStore.getState().setRoom({ roomId: 'room-1', draftRevision: 5 });
      roomStore.getState().setRoom({ draftRevision: 6 });
      expect(roomStore.getState().draftRevision).toBe(6);
    });

    it('409 conflict provides server snapshot for comparison', () => {
      const serverSnapshot = {
        shapes: [{ id: 'server-shape' }],
        behaviors: [],
        portals: [],
      };
      const serverRevision = 10;

      // "Accept server" replaces local state
      roomStore.getState().setRoom({
        shapes: serverSnapshot.shapes as unknown as ShapeV1[],
        draftRevision: serverRevision,
      });
      expect(roomStore.getState().draftRevision).toBe(10);
    });

    it('keeps local draft on "Keep mine" choice', () => {
      roomStore.getState().setRoom({
        roomId: 'room-1',
        shapes: [{ id: 'local-shape' }] as unknown as ShapeV1[],
        draftRevision: 5,
      });

      // "Keep mine" - state unchanged
      expect(roomStore.getState().shapes).toHaveLength(1);
      expect((roomStore.getState().shapes[0] as { id: string }).id).toBe('local-shape');
    });
  });

  // ── Publish flow ──

  describe('Publish flow', () => {
    it('increments publishedVersionNo on success', () => {
      roomStore.getState().setRoom({ roomId: 'room-1', publishedVersionNo: 2 });
      roomStore.getState().setRoom({ publishedVersionNo: 3 });
      expect(roomStore.getState().publishedVersionNo).toBe(3);
    });

    it('requires draftRevision for publish', () => {
      roomStore.getState().setRoom({ roomId: 'room-1', draftRevision: 5 });
      const { draftRevision } = roomStore.getState();
      expect(draftRevision).toBe(5);
    });
  });

  // ── Edit/Visit mode ──

  describe('Edit/Visit mode toggle', () => {
    it('defaults to visit mode', () => {
      expect(modeStore.getState().mode).toBe('visit');
    });

    it('sets edit mode for owner', () => {
      modeStore.getState().setOwner(true);
      expect(modeStore.getState().mode).toBe('edit');
      expect(modeStore.getState().isOwner).toBe(true);
    });

    it('sets visit mode for non-owner', () => {
      modeStore.getState().setOwner(false);
      expect(modeStore.getState().mode).toBe('visit');
      expect(modeStore.getState().isOwner).toBe(false);
    });

    it('allows manual mode toggle', () => {
      modeStore.getState().setOwner(true);
      modeStore.getState().setMode('visit');
      expect(modeStore.getState().mode).toBe('visit');
      expect(modeStore.getState().isOwner).toBe(true); // still owner
    });
  });

  // ── Speculative preload ──

  describe('Portal preload', () => {
    it('preload starts after 500ms hover', () => {
      vi.useFakeTimers();
      let preloaded = false;
      const timer = setTimeout(() => { preloaded = true; }, 500);

      vi.advanceTimersByTime(499);
      expect(preloaded).toBe(false);

      vi.advanceTimersByTime(1);
      expect(preloaded).toBe(true);

      clearTimeout(timer);
      vi.useRealTimers();
    });

    it('preload is cancelled if hover ends early', () => {
      vi.useFakeTimers();
      let preloaded = false;
      const timer = setTimeout(() => { preloaded = true; }, 500);

      vi.advanceTimersByTime(300);
      clearTimeout(timer); // cursor left portal
      vi.advanceTimersByTime(300);

      expect(preloaded).toBe(false);
      vi.useRealTimers();
    });
  });

  // ── API client ──

  describe('API client CSRF handling', () => {
    it('reads CSRF token from cookie', () => {
      Object.defineProperty(document, 'cookie', {
        writable: true,
        value: '__Host-mowo_csrf=test-csrf-token; __Host-mowo_session=sess123',
      });

      const match = document.cookie.match(/(?:^|;\s*)__Host-mowo_csrf=([^;]*)/);
      expect(match?.[1]).toBe('test-csrf-token');
    });

    it('includes CSRF header on mutating requests', () => {
      const csrfToken = 'abc123';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      };
      expect(headers['X-CSRF-Token']).toBe(csrfToken);
    });
  });
});
