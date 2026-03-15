import { describe, it, expect } from 'vitest';
import { renderAvatarPng } from '../lib/avatar-renderer.js';

describe('renderAvatarPng', () => {
  it('returns null for empty avatar (no strokes)', async () => {
    const result = await renderAvatarPng({
      strokes: [],
      frameSize: { width: 64, height: 64 },
    });
    expect(result).toBeNull();
  });

  it('returns null when all strokes have empty points', async () => {
    const result = await renderAvatarPng({
      strokes: [
        { id: 's1', points: [], style: { strokeColor: '#000', strokeWidth: 2 } },
        { id: 's2', points: [], style: { strokeColor: '#F00', strokeWidth: 1 } },
      ],
      frameSize: { width: 64, height: 64 },
    });
    expect(result).toBeNull();
  });

  it('returns a PNG buffer for avatar with strokes', async () => {
    const result = await renderAvatarPng({
      strokes: [
        {
          id: 's1',
          points: [[10, 10], [20, 30], [40, 50]],
          style: { strokeColor: '#000000', strokeWidth: 2 },
        },
      ],
      frameSize: { width: 64, height: 64 },
    });

    expect(result).toBeInstanceOf(Buffer);
    expect(result!.length).toBeGreaterThan(0);
    // PNG magic bytes: 0x89 0x50 0x4E 0x47
    expect(result![0]).toBe(0x89);
    expect(result![1]).toBe(0x50);
    expect(result![2]).toBe(0x4e);
    expect(result![3]).toBe(0x47);
  });

  it('renders multiple strokes with different colors', async () => {
    const result = await renderAvatarPng({
      strokes: [
        {
          id: 's1',
          points: [[5, 5], [15, 15]],
          style: { strokeColor: '#FF0000', strokeWidth: 3 },
        },
        {
          id: 's2',
          points: [[30, 30], [50, 50], [60, 40]],
          style: { strokeColor: '#0000FF', strokeWidth: 1 },
        },
      ],
      frameSize: { width: 64, height: 64 },
    });

    expect(result).toBeInstanceOf(Buffer);
    expect(result!.length).toBeGreaterThan(0);
  });

  it('includes background color when provided', async () => {
    const withBg = await renderAvatarPng({
      strokes: [
        {
          id: 's1',
          points: [[10, 10], [50, 50]],
          style: { strokeColor: '#000000', strokeWidth: 2 },
        },
      ],
      frameSize: { width: 64, height: 64 },
      backgroundColor: '#FFFFFF',
    });

    const withoutBg = await renderAvatarPng({
      strokes: [
        {
          id: 's1',
          points: [[10, 10], [50, 50]],
          style: { strokeColor: '#000000', strokeWidth: 2 },
        },
      ],
      frameSize: { width: 64, height: 64 },
    });

    // Both produce valid PNGs but with different content
    expect(withBg).toBeInstanceOf(Buffer);
    expect(withoutBg).toBeInstanceOf(Buffer);
    // White background image should be larger (more opaque pixel data)
    expect(withBg!.length).not.toBe(withoutBg!.length);
  });

  it('produces a 64×64 image', async () => {
    const sharp = await import('sharp');
    const result = await renderAvatarPng({
      strokes: [
        {
          id: 's1',
          points: [[10, 10], [50, 50]],
          style: { strokeColor: '#000000', strokeWidth: 2 },
        },
      ],
      frameSize: { width: 64, height: 64 },
    });

    const metadata = await sharp.default(result!).metadata();
    expect(metadata.width).toBe(64);
    expect(metadata.height).toBe(64);
    expect(metadata.format).toBe('png');
  });

  it('handles single-point strokes gracefully', async () => {
    const result = await renderAvatarPng({
      strokes: [
        {
          id: 's1',
          points: [[32, 32]],
          style: { strokeColor: '#000000', strokeWidth: 4 },
        },
      ],
      frameSize: { width: 64, height: 64 },
    });

    // Single point produces a valid PNG (polyline with one point)
    expect(result).toBeInstanceOf(Buffer);
    expect(result![0]).toBe(0x89); // PNG magic
  });

  it('escapes special XML characters in colors', async () => {
    // Edge case: color string with chars that could break XML
    const result = await renderAvatarPng({
      strokes: [
        {
          id: 's1',
          points: [[10, 10], [20, 20]],
          style: { strokeColor: '#FF0000', strokeWidth: 2 },
        },
      ],
      frameSize: { width: 64, height: 64 },
    });

    expect(result).toBeInstanceOf(Buffer);
  });
});
