/**
 * Pure helpers to turn a YOLO (Ultralytics) TFLite output into domino tiles.
 * Nothing here touches native code, so it is fully unit tested.
 *
 * Model contract (see training/README.md):
 * - Input: [1, H, W, 3] RGB, float32 in 0..1 (or uint8 0..255).
 * - Output: [1, 4 + 28, N] with rows cx, cy, w, h (normalized 0..1)
 *   followed by one score per class, in DOMINO_CLASSES order.
 */

export type Tile = [number, number];

/** The 28 tiles of a double-six set, in the order the model was trained. */
export const DOMINO_CLASSES: Tile[] = (() => {
  const classes: Tile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = 0; b <= a; b++) {
      classes.push([a, b]);
    }
  }
  return classes;
})();

export type Detection = {
  /** Box in normalized coordinates (0..1): x1, y1, x2, y2 */
  box: [number, number, number, number];
  score: number;
  classIndex: number;
};

export function sumTiles(tiles: Tile[]): number {
  return tiles.reduce((acc, [a, b]) => acc + a + b, 0);
}

type PixelFormat =
  | 'ARGB'
  | 'BGRA'
  | 'ABGR'
  | 'RGBA'
  | 'XRGB'
  | 'BGRX'
  | 'XBGR'
  | 'RGBX'
  | 'RGB'
  | 'BGR'
  | 'unknown';

/** Byte offsets of R, G and B, and bytes per pixel, for each format. */
function channelLayout(format: PixelFormat): {
  r: number;
  g: number;
  b: number;
  stride: number;
} {
  switch (format) {
    case 'RGBA':
    case 'RGBX':
      return { r: 0, g: 1, b: 2, stride: 4 };
    case 'BGRA':
    case 'BGRX':
      return { r: 2, g: 1, b: 0, stride: 4 };
    case 'ARGB':
    case 'XRGB':
      return { r: 1, g: 2, b: 3, stride: 4 };
    case 'ABGR':
    case 'XBGR':
      return { r: 3, g: 2, b: 1, stride: 4 };
    case 'RGB':
      return { r: 0, g: 1, b: 2, stride: 3 };
    case 'BGR':
      return { r: 2, g: 1, b: 0, stride: 3 };
    default:
      throw new Error(`Unsupported pixel format: ${format}`);
  }
}

/**
 * Converts native pixel data to the model's input tensor (RGB, HWC).
 * float32 inputs are scaled to 0..1, uint8 inputs keep 0..255.
 */
export function pixelsToInputTensor(
  pixels: ArrayBuffer,
  width: number,
  height: number,
  format: PixelFormat,
  dataType: 'float32' | 'uint8',
): ArrayBuffer {
  const { r, g, b, stride } = channelLayout(format);
  const src = new Uint8Array(pixels);
  const count = width * height;
  // Some platforms pad each row; derive the real row length from the buffer.
  const rowBytes = Math.floor(src.length / height);
  const out =
    dataType === 'float32'
      ? new Float32Array(count * 3)
      : new Uint8Array(count * 3);
  const scale = dataType === 'float32' ? 1 / 255 : 1;
  let o = 0;
  for (let y = 0; y < height; y++) {
    let i = y * rowBytes;
    for (let x = 0; x < width; x++, i += stride) {
      out[o++] = src[i + r] * scale;
      out[o++] = src[i + g] * scale;
      out[o++] = src[i + b] * scale;
    }
  }
  return out.buffer as ArrayBuffer;
}

function iou(a: Detection['box'], b: Detection['box']): number {
  const x1 = Math.max(a[0], b[0]);
  const y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[2], b[2]);
  const y2 = Math.min(a[3], b[3]);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const areaA = (a[2] - a[0]) * (a[3] - a[1]);
  const areaB = (b[2] - b[0]) * (b[3] - b[1]);
  const union = areaA + areaB - inter;
  return union <= 0 ? 0 : inter / union;
}

/**
 * Class-agnostic non-maximum suppression: one physical tile should give one
 * detection, even if the model is unsure between two similar classes.
 */
export function nonMaxSuppression(
  detections: Detection[],
  iouThreshold = 0.5,
): Detection[] {
  const sorted = [...detections].sort((a, b) => b.score - a.score);
  const kept: Detection[] = [];
  for (const det of sorted) {
    if (kept.every((k) => iou(k.box, det.box) < iouThreshold)) {
      kept.push(det);
    }
  }
  return kept;
}

/**
 * Decodes the raw YOLO output tensor of shape [1, 4 + numClasses, N].
 * If boxes come in pixels instead of 0..1 they are normalized by inputSize.
 */
export function decodeYoloOutput(
  output: Float32Array,
  shape: number[],
  options: {
    numClasses?: number;
    scoreThreshold?: number;
    iouThreshold?: number;
    inputSize?: number;
  } = {},
): Detection[] {
  const {
    numClasses = DOMINO_CLASSES.length,
    scoreThreshold = 0.4,
    iouThreshold = 0.5,
    inputSize = 640,
  } = options;

  const dims = shape.length === 3 ? shape.slice(1) : shape;
  if (dims.length !== 2) {
    throw new Error(`Unexpected output shape: [${shape.join(', ')}]`);
  }
  const channels = 4 + numClasses;
  // Ultralytics exports [C, N]; some converters give [N, C].
  let n: number;
  let at: (row: number, anchor: number) => number;
  if (dims[0] === channels) {
    n = dims[1];
    at = (row, anchor) => output[row * n + anchor];
  } else if (dims[1] === channels) {
    n = dims[0];
    at = (row, anchor) => output[anchor * channels + row];
  } else {
    throw new Error(
      `Output has ${dims.join('x')} values but the app expects ${channels} channels (${numClasses} classes)`,
    );
  }

  const detections: Detection[] = [];
  for (let i = 0; i < n; i++) {
    let best = -1;
    let bestScore = scoreThreshold;
    for (let c = 0; c < numClasses; c++) {
      const s = at(4 + c, i);
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    if (best < 0) continue;
    let cx = at(0, i);
    let cy = at(1, i);
    let w = at(2, i);
    let h = at(3, i);
    if (cx > 1.5 || cy > 1.5 || w > 1.5 || h > 1.5) {
      cx /= inputSize;
      cy /= inputSize;
      w /= inputSize;
      h /= inputSize;
    }
    detections.push({
      box: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2],
      score: bestScore,
      classIndex: best,
    });
  }
  return nonMaxSuppression(detections, iouThreshold);
}

/** Turns detections into tiles, sorted top-to-bottom then left-to-right. */
export function detectionsToTiles(detections: Detection[]): Tile[] {
  return [...detections]
    .sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0])
    .map((d) => {
      const [a, b] = DOMINO_CLASSES[d.classIndex];
      return [a, b] as Tile;
    });
}
