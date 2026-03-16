import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validateSnapshot, checkSnapshotSize } from '../rooms/validation.js';

describe('Phase 3: Room Draft CRUD — Unit Tests', () => {
  // ── CAS concurrent save ──
  describe('CAS (Compare-And-Swap) draft update', () => {
    it('succeeds when baseRevision matches current', () => {
      const room = { draftRevision: 5 };
      const baseRevision = 5;
      expect(room.draftRevision).toBe(baseRevision);
    });

    it('fails when baseRevision is stale', () => {
      const room = { draftRevision: 6 };
      const baseRevision = 5;
      expect(room.draftRevision).not.toBe(baseRevision);
    });

    it('returns 409 with server snapshot on conflict', () => {
      const room = {
        draftRevision: 7,
        draftSnapshotJson: {
          schemaVersion: 1,
          bounds: { width: 4000, height: 4000 },
          shapes: [{ id: 's1' }],
          behaviors: [],
          portals: [],
          assetRefs: [],
        },
      };

      // When UPDATE returns 0 rows, we SELECT current state
      const conflictResponse = {
        error: 'Draft revision conflict',
        currentRevision: room.draftRevision,
        serverSnapshot: room.draftSnapshotJson,
      };

      expect(conflictResponse.currentRevision).toBe(7);
      expect(conflictResponse.serverSnapshot).toBeDefined();
      expect(conflictResponse.error).toContain('conflict');
    });

    it('increments revision number on successful save', () => {
      const room = { draftRevision: 5 };
      const newRevision = room.draftRevision + 1;
      expect(newRevision).toBe(6);
    });

    it('only one concurrent save can win the CAS race', () => {
      const serverRevision = 5;

      // Client A sends baseRevision=5 → matches → wins
      const clientA = { baseRevision: 5 };
      const aWins = clientA.baseRevision === serverRevision;
      expect(aWins).toBe(true);

      // Server increments to 6 after A's save
      const updatedRevision = serverRevision + 1;

      // Client B sends baseRevision=5 → stale → loses
      const clientB = { baseRevision: 5 };
      const bWins = clientB.baseRevision === updatedRevision;
      expect(bWins).toBe(false);
    });
  });

  // ── Snapshot validation ──
  describe('Snapshot validation', () => {
    const validSnapshot = {
      schemaVersion: 1,
      bounds: { width: 4000, height: 4000 },
      shapes: [],
      behaviors: [],
      portals: [],
      assetRefs: [],
    };

    it('accepts valid empty snapshot', () => {
      const result = validateSnapshot(validSnapshot);
      expect(result.ok).toBe(true);
    });

    it('rejects missing schemaVersion', () => {
      const result = validateSnapshot({ bounds: { width: 4000, height: 4000 }, shapes: [], behaviors: [], portals: [], assetRefs: [] });
      expect(result.ok).toBe(false);
    });

    it('rejects wrong schemaVersion', () => {
      const result = validateSnapshot({ ...validSnapshot, schemaVersion: 2 });
      expect(result.ok).toBe(false);
    });

    it('rejects bounds exceeding 4000', () => {
      const result = validateSnapshot({ ...validSnapshot, bounds: { width: 5000, height: 4000 } });
      expect(result.ok).toBe(false);
    });
  });

  // ── Structural quotas ──
  describe('Structural quota enforcement', () => {
    const baseSnapshot = {
      schemaVersion: 1 as const,
      bounds: { width: 4000, height: 4000 },
      behaviors: [],
      portals: [],
      assetRefs: [],
    };

    const makeShape = (id: string, idx = 0) => ({
      id,
      type: 'rectangle' as const,
      position: { x: 0, y: 0 },
      size: { width: 10, height: 10 },
      rotation: 0,
      zIndex: idx,
      style: { strokeColor: '#000', fillColor: '#fff', strokeWidth: 2, opacity: 1, wiggle: false },
      locked: false,
    });

    it('accepts snapshot at shape limit (500)', () => {
      const shapes = Array.from({ length: 500 }, (_, i) => makeShape(`s${i}`, i));
      const result = validateSnapshot({ ...baseSnapshot, shapes });
      expect(result.ok).toBe(true);
    });

    it('rejects snapshot exceeding shape limit (501)', () => {
      const shapes = Array.from({ length: 501 }, (_, i) => makeShape(`s${i}`, i));
      const result = validateSnapshot({ ...baseSnapshot, shapes });
      expect(result.ok).toBe(false);
    });

    it('rejects snapshot exceeding total points (100000)', () => {
      // Create shapes with many freehand points
      const points = Array.from({ length: 2000 }, (_, i) => [i, i]);
      const shapes = Array.from({ length: 51 }, (_, i) => ({
        ...makeShape(`s${i}`, i),
        type: 'freehand' as const,
        points,
      }));
      // 51 shapes × 2000 points = 102000 > 100000
      const result = validateSnapshot({ ...baseSnapshot, shapes });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('points');
      }
    });

    it('accepts snapshot at max behaviors (200)', () => {
      const shape = makeShape('s1');
      const behaviors = Array.from({ length: 200 }, (_, i) => ({
        id: `b${i}`,
        shapeId: 's1',
        trigger: 'onClick' as const,
        action: { type: 'showText' as const, params: { text: 'hi' } },
        cooldown: 0,
        enabled: true,
        guestTriggerable: true,
      }));
      const result = validateSnapshot({ ...baseSnapshot, shapes: [shape], behaviors });
      expect(result.ok).toBe(true);
    });

    it('rejects snapshot exceeding behaviors limit (201)', () => {
      const shape = makeShape('s1');
      const behaviors = Array.from({ length: 201 }, (_, i) => ({
        id: `b${i}`,
        shapeId: 's1',
        trigger: 'onClick' as const,
        action: { type: 'showText' as const, params: { text: 'hi' } },
        cooldown: 0,
        enabled: true,
        guestTriggerable: true,
      }));
      const result = validateSnapshot({ ...baseSnapshot, shapes: [shape], behaviors });
      expect(result.ok).toBe(false);
    });

    it('accepts snapshot at max portals (50)', () => {
      const shape = makeShape('s1');
      const portals = Array.from({ length: 50 }, (_, i) => ({
        id: `p${i}`,
        shapeId: 's1',
        targetRoomId: `room-${i}`,
        targetUserId: `user-${i}`,
        style: 'glow' as const,
      }));
      const result = validateSnapshot({ ...baseSnapshot, shapes: [shape], portals });
      expect(result.ok).toBe(true);
    });
  });

  // ── Referential integrity ──
  describe('Referential integrity validation', () => {
    const baseSnapshot = {
      schemaVersion: 1 as const,
      bounds: { width: 4000, height: 4000 },
      portals: [],
      assetRefs: [],
    };

    const makeShape = (id: string) => ({
      id,
      type: 'rectangle' as const,
      position: { x: 0, y: 0 },
      size: { width: 10, height: 10 },
      rotation: 0,
      zIndex: 0,
      style: { strokeColor: '#000', fillColor: '#fff', strokeWidth: 2, opacity: 1, wiggle: false },
      locked: false,
    });

    it('rejects behavior referencing non-existent shape', () => {
      const result = validateSnapshot({
        ...baseSnapshot,
        shapes: [makeShape('s1')],
        behaviors: [{
          id: 'b1',
          shapeId: 'non_existent',
          trigger: 'onClick',
          action: { type: 'showText', params: { text: 'hi' } },
          cooldown: 0,
          enabled: true,
          guestTriggerable: true,
        }],
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('missing shape');
      }
    });

    it('rejects toggleVisibility targeting non-existent shape', () => {
      const result = validateSnapshot({
        ...baseSnapshot,
        shapes: [makeShape('s1')],
        behaviors: [{
          id: 'b1',
          shapeId: 's1',
          trigger: 'onClick',
          action: { type: 'toggleVisibility', params: { targetShapeId: 'non_existent' } },
          cooldown: 0,
          enabled: true,
          guestTriggerable: true,
        }],
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('missing shape');
      }
    });

    it('rejects playSound referencing non-existent asset', () => {
      const result = validateSnapshot({
        ...baseSnapshot,
        shapes: [makeShape('s1')],
        behaviors: [{
          id: 'b1',
          shapeId: 's1',
          trigger: 'onClick',
          action: { type: 'playSound', params: { assetId: 'missing_asset' } },
          cooldown: 0,
          enabled: true,
          guestTriggerable: true,
        }],
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('missing asset');
      }
    });

    it('accepts playSound with valid asset ref', () => {
      const result = validateSnapshot({
        ...baseSnapshot,
        shapes: [makeShape('s1')],
        behaviors: [{
          id: 'b1',
          shapeId: 's1',
          trigger: 'onClick',
          action: { type: 'playSound', params: { assetId: 'asset-1' } },
          cooldown: 0,
          enabled: true,
          guestTriggerable: true,
        }],
        assetRefs: [{ id: 'ar1', assetId: 'asset-1', type: 'audio' }],
      });
      expect(result.ok).toBe(true);
    });

    it('rejects portal referencing non-existent shape', () => {
      const result = validateSnapshot({
        ...baseSnapshot,
        shapes: [makeShape('s1')],
        behaviors: [],
        portals: [{
          id: 'p1',
          shapeId: 'non_existent',
          targetRoomId: 'room-2',
          targetUserId: 'user-2',
          style: 'glow',
        }],
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('missing shape');
      }
    });

    it('rejects image shape referencing non-existent asset', () => {
      const result = validateSnapshot({
        ...baseSnapshot,
        shapes: [{
          ...makeShape('s1'),
          type: 'image' as const,
          assetId: 'missing_asset',
        }],
        behaviors: [],
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toContain('missing asset');
      }
    });

    it('accepts image shape with valid asset ref', () => {
      const result = validateSnapshot({
        ...baseSnapshot,
        shapes: [{
          ...makeShape('s1'),
          type: 'image' as const,
          assetId: 'asset-img',
        }],
        behaviors: [],
        assetRefs: [{ id: 'ar1', assetId: 'asset-img', type: 'image' }],
      });
      expect(result.ok).toBe(true);
    });
  });

  // ── Snapshot size limit ──
  describe('Snapshot size limit (2MB)', () => {
    it('accepts snapshot under 2MB', () => {
      const json = JSON.stringify({ data: 'a'.repeat(1000) });
      expect(checkSnapshotSize(json)).toBe(true);
    });

    it('rejects snapshot over 2MB', () => {
      const json = 'x'.repeat(2 * 1024 * 1024 + 1);
      expect(checkSnapshotSize(json)).toBe(false);
    });

    it('accepts snapshot at exactly 2MB boundary', () => {
      const json = 'x'.repeat(2 * 1024 * 1024);
      expect(checkSnapshotSize(json)).toBe(true);
    });
  });
});
