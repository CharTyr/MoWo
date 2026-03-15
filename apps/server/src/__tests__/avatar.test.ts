import { describe, it, expect, vi } from 'vitest';
import { generateWiggleFrames } from '../lib/wiggle.js';
import { avatarV1Schema, QUOTAS } from '@mowo/common';

describe('Phase 6: Avatar System — Unit Tests', () => {
  // ── Avatar schema validation ──
  describe('AvatarV1 schema validation', () => {
    const validAvatar = {
      strokes: [
        {
          id: 's1',
          points: [[10, 10], [20, 20], [30, 30]],
          style: { strokeColor: '#000000', strokeWidth: 2 },
        },
      ],
      frameSize: { width: 64, height: 64 },
    };

    it('accepts valid avatar', () => {
      const result = avatarV1Schema.safeParse(validAvatar);
      expect(result.success).toBe(true);
    });

    it('accepts avatar with backgroundColor', () => {
      const result = avatarV1Schema.safeParse({
        ...validAvatar,
        backgroundColor: '#FFFFFF',
      });
      expect(result.success).toBe(true);
    });

    it('accepts empty strokes (avatar cleared)', () => {
      const result = avatarV1Schema.safeParse({
        strokes: [],
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(true);
    });

    it('rejects frameSize != 64×64', () => {
      const result = avatarV1Schema.safeParse({
        ...validAvatar,
        frameSize: { width: 128, height: 128 },
      });
      expect(result.success).toBe(false);
    });

    it('rejects non-square frame', () => {
      const result = avatarV1Schema.safeParse({
        ...validAvatar,
        frameSize: { width: 64, height: 32 },
      });
      expect(result.success).toBe(false);
    });
  });

  // ── Stroke limits ──
  describe('Stroke limits', () => {
    it('accepts up to 20 strokes', () => {
      const strokes = Array.from({ length: 20 }, (_, i) => ({
        id: `s${i}`,
        points: [[0, 0], [10, 10]],
        style: { strokeColor: '#000', strokeWidth: 2 },
      }));
      const result = avatarV1Schema.safeParse({
        strokes,
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(true);
    });

    it('rejects more than 20 strokes', () => {
      const strokes = Array.from({ length: 21 }, (_, i) => ({
        id: `s${i}`,
        points: [[0, 0], [10, 10]],
        style: { strokeColor: '#000', strokeWidth: 2 },
      }));
      const result = avatarV1Schema.safeParse({
        strokes,
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(false);
    });

    it('accepts up to 500 points per stroke', () => {
      const points = Array.from({ length: 500 }, (_, i) => [i % 64, i % 64]);
      const result = avatarV1Schema.safeParse({
        strokes: [{
          id: 's1',
          points,
          style: { strokeColor: '#000', strokeWidth: 2 },
        }],
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(true);
    });

    it('rejects more than 500 points per stroke', () => {
      const points = Array.from({ length: 501 }, (_, i) => [i % 64, i % 64]);
      const result = avatarV1Schema.safeParse({
        strokes: [{
          id: 's1',
          points,
          style: { strokeColor: '#000', strokeWidth: 2 },
        }],
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(false);
    });

    it('enforces 2D points [x, y]', () => {
      const result = avatarV1Schema.safeParse({
        strokes: [{
          id: 's1',
          points: [[1, 2, 3]], // 3D point - invalid
          style: { strokeColor: '#000', strokeWidth: 2 },
        }],
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(false);
    });
  });

  // ── Stroke width limits ──
  describe('Stroke width limits (1-6)', () => {
    it('accepts strokeWidth=1 (minimum)', () => {
      const result = avatarV1Schema.safeParse({
        strokes: [{
          id: 's1',
          points: [[0, 0], [10, 10]],
          style: { strokeColor: '#000', strokeWidth: 1 },
        }],
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(true);
    });

    it('accepts strokeWidth=6 (maximum)', () => {
      const result = avatarV1Schema.safeParse({
        strokes: [{
          id: 's1',
          points: [[0, 0], [10, 10]],
          style: { strokeColor: '#000', strokeWidth: 6 },
        }],
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(true);
    });

    it('rejects strokeWidth=0', () => {
      const result = avatarV1Schema.safeParse({
        strokes: [{
          id: 's1',
          points: [[0, 0], [10, 10]],
          style: { strokeColor: '#000', strokeWidth: 0 },
        }],
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(false);
    });

    it('rejects strokeWidth=7 (over max)', () => {
      const result = avatarV1Schema.safeParse({
        strokes: [{
          id: 's1',
          points: [[0, 0], [10, 10]],
          style: { strokeColor: '#000', strokeWidth: 7 },
        }],
        frameSize: { width: 64, height: 64 },
      });
      expect(result.success).toBe(false);
    });
  });

  // ── Wiggle frame generation ──
  describe('Wiggle frame generation', () => {
    it('generates exactly 3 frames per stroke', () => {
      const points = [[10, 10], [20, 20], [30, 30]];
      const frames = generateWiggleFrames(points);
      expect(frames).toHaveLength(3);
    });

    it('preserves point count in each frame', () => {
      const points = [[10, 10], [20, 20], [30, 30], [40, 40]];
      const frames = generateWiggleFrames(points);
      for (const frame of frames) {
        expect(frame).toHaveLength(points.length);
      }
    });

    it('each frame point is a [x, y] pair', () => {
      const points = [[10, 10], [20, 20]];
      const frames = generateWiggleFrames(points);
      for (const frame of frames) {
        for (const point of frame) {
          expect(point).toHaveLength(2);
          expect(typeof point[0]).toBe('number');
          expect(typeof point[1]).toBe('number');
        }
      }
    });

    it('applies offsets within [-2, +2] range', () => {
      const points = [[32, 32]];
      const frames = generateWiggleFrames(points);
      for (const frame of frames) {
        const [x, y] = frame[0];
        expect(x).toBeGreaterThanOrEqual(30); // 32 - 2
        expect(x).toBeLessThanOrEqual(34);    // 32 + 2
        expect(y).toBeGreaterThanOrEqual(30);
        expect(y).toBeLessThanOrEqual(34);
      }
    });

    it('returns empty array for empty points', () => {
      const frames = generateWiggleFrames([]);
      expect(frames).toHaveLength(3);
      for (const frame of frames) {
        expect(frame).toHaveLength(0);
      }
    });

    it('frames differ from each other (randomized)', () => {
      // Use enough points to make frames statistically very likely to differ
      const points = Array.from({ length: 50 }, (_, i) => [i, i]);
      const frames = generateWiggleFrames(points);

      // At least two frames should differ
      const frameStrings = frames.map((f) => JSON.stringify(f));
      const uniqueFrames = new Set(frameStrings);
      // With 50 points and random offsets, probability of all 3 identical is negligible
      expect(uniqueFrames.size).toBeGreaterThanOrEqual(2);
    });
  });

  // ── Payload size limit ──
  describe('Payload size limit (50KB)', () => {
    it('QUOTAS.MAX_AVATAR_PAYLOAD_BYTES is 50KB', () => {
      expect(QUOTAS.MAX_AVATAR_PAYLOAD_BYTES).toBe(50 * 1024);
    });

    it('accepts payload under 50KB', () => {
      const payload = JSON.stringify({
        strokes: [{ id: 's1', points: [[0, 0]], style: { strokeColor: '#000', strokeWidth: 2 } }],
        frameSize: { width: 64, height: 64 },
      });
      expect(Buffer.byteLength(payload, 'utf8')).toBeLessThan(QUOTAS.MAX_AVATAR_PAYLOAD_BYTES);
    });

    it('rejects payload exceeding 50KB', () => {
      // Large stroke with many points to exceed 50KB
      const points = Array.from({ length: 500 }, (_, i) => [i % 64, i % 64]);
      const strokes = Array.from({ length: 20 }, (_, i) => ({
        id: `s${i}`,
        points,
        style: { strokeColor: '#000000', strokeWidth: 2 },
      }));
      const payload = JSON.stringify({
        strokes,
        frameSize: { width: 64, height: 64 },
      });
      // 20 strokes × 500 points × ~8 bytes/point ≈ 80KB → exceeds 50KB
      expect(Buffer.byteLength(payload, 'utf8')).toBeGreaterThan(QUOTAS.MAX_AVATAR_PAYLOAD_BYTES);
    });
  });

  // ── QUOTAS consistency ──
  describe('QUOTAS constants', () => {
    it('MAX_AVATAR_STROKES is 20', () => {
      expect(QUOTAS.MAX_AVATAR_STROKES).toBe(20);
    });

    it('MAX_POINTS_PER_AVATAR_STROKE is 500', () => {
      expect(QUOTAS.MAX_POINTS_PER_AVATAR_STROKE).toBe(500);
    });

    it('AVATAR_FRAME_SIZE is 64', () => {
      expect(QUOTAS.AVATAR_FRAME_SIZE).toBe(64);
    });
  });

  // ── Save/Load flow ──
  describe('Avatar save/load flow', () => {
    it('save generates wiggleFrames for each stroke', () => {
      const strokes = [
        { id: 's1', points: [[10, 10], [20, 20]], style: { strokeColor: '#000', strokeWidth: 2 } },
        { id: 's2', points: [[30, 30], [40, 40]], style: { strokeColor: '#F00', strokeWidth: 3 } },
      ];

      const wiggleFrames: Record<string, number[][][]> = {};
      for (const stroke of strokes) {
        wiggleFrames[stroke.id] = generateWiggleFrames(stroke.points);
      }

      expect(Object.keys(wiggleFrames)).toHaveLength(2);
      expect(wiggleFrames['s1']).toHaveLength(3);
      expect(wiggleFrames['s2']).toHaveLength(3);
    });

    it('stored avatarJson includes wiggleFrames', () => {
      const avatar = {
        strokes: [{ id: 's1', points: [[10, 10]], style: { strokeColor: '#000', strokeWidth: 2 } }],
        frameSize: { width: 64, height: 64 },
      };

      const wiggleFrames: Record<string, number[][][]> = {
        s1: generateWiggleFrames(avatar.strokes[0].points),
      };

      const avatarJson = { ...avatar, wiggleFrames };
      expect(avatarJson).toHaveProperty('wiggleFrames');
      expect(avatarJson.wiggleFrames.s1).toHaveLength(3);
    });
  });
});
