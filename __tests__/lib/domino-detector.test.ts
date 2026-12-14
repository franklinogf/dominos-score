import {
  decodeYoloOutput,
  detectionsToTiles,
  DOMINO_CLASSES,
  nonMaxSuppression,
  pixelsToInputTensor,
  sumTiles,
  type Detection,
} from '@/lib/domino-detector';

const NC = DOMINO_CLASSES.length;
const classOf = (a: number, b: number) =>
  DOMINO_CLASSES.findIndex(([x, y]) => x === a && y === b);

/** Builds a [1, 4 + NC, N] tensor from simple anchor descriptions. */
function buildOutput(
  anchors: {
    cx: number;
    cy: number;
    w: number;
    h: number;
    cls: number;
    score: number;
  }[],
) {
  const n = anchors.length;
  const data = new Float32Array((4 + NC) * n);
  anchors.forEach((a, i) => {
    data[0 * n + i] = a.cx;
    data[1 * n + i] = a.cy;
    data[2 * n + i] = a.w;
    data[3 * n + i] = a.h;
    data[(4 + a.cls) * n + i] = a.score;
  });
  return { data, shape: [1, 4 + NC, n] };
}

describe('DOMINO_CLASSES', () => {
  it('has the 28 tiles of a double-six set, no duplicates', () => {
    expect(NC).toBe(28);
    const keys = new Set(DOMINO_CLASSES.map(([a, b]) => `${a}-${b}`));
    expect(keys.size).toBe(28);
    expect(DOMINO_CLASSES[0]).toEqual([0, 0]);
    expect(DOMINO_CLASSES[27]).toEqual([6, 6]);
  });

  it('sums to 168 pips for a full set', () => {
    expect(sumTiles(DOMINO_CLASSES)).toBe(168);
  });
});

describe('pixelsToInputTensor', () => {
  it('converts RGBA to normalized RGB floats', () => {
    const rgba = new Uint8Array([255, 0, 51, 255, 0, 255, 0, 255]).buffer;
    const out = new Float32Array(
      pixelsToInputTensor(rgba, 2, 1, 'RGBA', 'float32'),
    );
    expect(Array.from(out)).toEqual(
      [1, 0, 0.2, 0, 1, 0].map((v) => Math.fround(v)),
    );
  });

  it('reorders BGRA and keeps uint8 values', () => {
    const bgra = new Uint8Array([10, 20, 30, 255]).buffer;
    const out = new Uint8Array(
      pixelsToInputTensor(bgra, 1, 1, 'BGRA', 'uint8'),
    );
    expect(Array.from(out)).toEqual([30, 20, 10]);
  });

  it('skips row padding', () => {
    // 1x2 RGB image with 1 byte of padding per row (rowBytes = 4)
    const rgb = new Uint8Array([1, 2, 3, 0, 4, 5, 6, 0]).buffer;
    const out = new Uint8Array(pixelsToInputTensor(rgb, 1, 2, 'RGB', 'uint8'));
    expect(Array.from(out)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('decodeYoloOutput', () => {
  it('keeps confident detections and drops weak ones', () => {
    const { data, shape } = buildOutput([
      { cx: 0.2, cy: 0.2, w: 0.1, h: 0.2, cls: classOf(6, 4), score: 0.9 },
      { cx: 0.7, cy: 0.7, w: 0.1, h: 0.2, cls: classOf(3, 1), score: 0.2 },
    ]);
    const dets = decodeYoloOutput(data, shape);
    expect(dets).toHaveLength(1);
    expect(dets[0].classIndex).toBe(classOf(6, 4));
    expect(dets[0].box[0]).toBeCloseTo(0.15);
    expect(dets[0].box[3]).toBeCloseTo(0.3);
  });

  it('merges overlapping boxes of the same tile', () => {
    const { data, shape } = buildOutput([
      { cx: 0.5, cy: 0.5, w: 0.2, h: 0.4, cls: classOf(5, 5), score: 0.8 },
      { cx: 0.51, cy: 0.5, w: 0.2, h: 0.4, cls: classOf(5, 4), score: 0.6 },
      { cx: 0.1, cy: 0.1, w: 0.1, h: 0.1, cls: classOf(0, 0), score: 0.7 },
    ]);
    const tiles = detectionsToTiles(decodeYoloOutput(data, shape));
    expect(tiles).toEqual([
      [0, 0],
      [5, 5],
    ]);
  });

  it('normalizes pixel coordinates', () => {
    const { data, shape } = buildOutput([
      { cx: 320, cy: 320, w: 64, h: 128, cls: 0, score: 0.9 },
    ]);
    const [det] = decodeYoloOutput(data, shape, { inputSize: 640 });
    expect(det.box[0]).toBeCloseTo(0.45);
    expect(det.box[1]).toBeCloseTo(0.4);
  });

  it('accepts the transposed [1, N, C] layout', () => {
    const data = new Float32Array(4 + NC);
    data.set([0.5, 0.5, 0.1, 0.1]);
    data[4 + classOf(2, 1)] = 0.95;
    const dets = decodeYoloOutput(data, [1, 1, 4 + NC]);
    expect(detectionsToTiles(dets)).toEqual([[2, 1]]);
  });

  it('throws when the model has a different number of classes', () => {
    expect(() =>
      decodeYoloOutput(new Float32Array(10 * 5), [1, 10, 5]),
    ).toThrow(/28 classes/);
  });
});

describe('nonMaxSuppression', () => {
  it('keeps separate tiles that do not overlap', () => {
    const dets: Detection[] = [
      { box: [0, 0, 0.1, 0.1], score: 0.9, classIndex: 1 },
      { box: [0.5, 0.5, 0.6, 0.6], score: 0.8, classIndex: 2 },
    ];
    expect(nonMaxSuppression(dets)).toHaveLength(2);
  });
});
