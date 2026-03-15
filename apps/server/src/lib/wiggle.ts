const WIGGLE_OFFSETS = [-2, -1, -1, 0, 1, 1, 2];

export function generateWiggleFrames(points: number[][]): number[][][] {
  const frames: number[][][] = [];
  for (let f = 0; f < 3; f++) {
    frames.push(
      points.map(([x, y]) => [
        x + WIGGLE_OFFSETS[Math.floor(Math.random() * 7)],
        y + WIGGLE_OFFSETS[Math.floor(Math.random() * 7)],
      ]),
    );
  }
  return frames;
}
