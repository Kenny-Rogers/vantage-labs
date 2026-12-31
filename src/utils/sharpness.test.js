import { laplacianVariance, rankBySharpness, selectKeepers } from './sharpness';

// Build an RGBA image from a function returning a gray level per pixel.
function image(width, height, level) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      data[p] = data[p + 1] = data[p + 2] = level(x, y);
      data[p + 3] = 255;
    }
  }
  return { data, width, height };
}

test('a flat image has no sharpness', () => {
  expect(laplacianVariance(image(16, 16, () => 120))).toBeCloseTo(0, 3);
});

test('a hard edge scores higher than a soft ramp', () => {
  const hard = laplacianVariance(image(32, 32, (x) => (x < 16 ? 0 : 255)));
  const soft = laplacianVariance(
    image(32, 32, (x) => Math.max(0, Math.min(255, (x - 8) * 16)))
  );
  expect(hard).toBeGreaterThan(soft);
});

test('matches a hand-computed value', () => {
  // One white pixel at (1,1) of a 4x4 image. Interior Laplacians are
  // -1020, 255, 255, 0, so the variance is 276356.25.
  const v = laplacianVariance(image(4, 4, (x, y) => (x === 1 && y === 1 ? 255 : 0)));
  expect(v).toBeCloseTo(276356.25, 0);
});

test('images too small for the kernel score zero', () => {
  expect(laplacianVariance(image(2, 2, (x) => x * 255))).toBe(0);
});

test('ranks sharpest first without mutating the input', () => {
  const input = [{ sharpness: 1 }, { sharpness: 9 }, { sharpness: 4 }];
  expect(rankBySharpness(input).map((i) => i.sharpness)).toEqual([9, 4, 1]);
  expect(input[0].sharpness).toBe(1);
});

test('keepers respect both the limit and the minimum score', () => {
  const ranked = [{ sharpness: 9 }, { sharpness: 4 }, { sharpness: 1 }];
  expect(selectKeepers(ranked, { limit: 1 })).toHaveLength(1);
  expect(selectKeepers(ranked, { limit: 3, minScore: 4 })).toHaveLength(2);
});
