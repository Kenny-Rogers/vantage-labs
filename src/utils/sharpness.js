/**
 * sharpness.js — score still images by focus, in the browser.
 *
 * The score is the variance of the image's Laplacian. The Laplacian responds
 * to edges, so a crisp image produces widely spread values (high variance)
 * and a blurred one produces values bunched near zero (low variance).
 *
 * This is the JavaScript sibling of `_analyze_array` in
 * python/frame_extraction/extractor.py: same luminance weights, same
 * 4-neighbour kernel, same skipped 1px border. Keep the two in step.
 *
 * Scores are relative. They depend on resolution and subject, so compare
 * images of the same scene and size rather than reading one as an absolute.
 */

/**
 * @param {{data: Uint8ClampedArray|number[], width: number, height: number}} imageData
 *        RGBA pixels, as returned by CanvasRenderingContext2D.getImageData.
 * @returns {number} Laplacian variance (higher = sharper)
 */
export function laplacianVariance({ data, width, height }) {
  // The kernel needs a neighbour on every side.
  if (width < 3 || height < 3) return 0;

  const gray = new Float32Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }

  let sum = 0;
  let sumSq = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap =
        gray[i - width] + gray[i + width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
    }
  }

  const n = (width - 2) * (height - 2);
  const mean = sum / n;
  return Math.max(0, sumSq / n - mean * mean);
}

/** Return a new array ordered sharpest first. */
export function rankBySharpness(items) {
  return [...items].sort((a, b) => b.sharpness - a.sharpness);
}

/** Keep the top `limit` ranked items that also score at least `minScore`. */
export function selectKeepers(ranked, { limit = Infinity, minScore = 0 } = {}) {
  return ranked.filter((item) => item.sharpness >= minScore).slice(0, limit);
}

/** Decode an image File and score it at its native resolution. */
export async function scoreImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);

    return {
      width: canvas.width,
      height: canvas.height,
      sharpness: laplacianVariance(pixels),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
