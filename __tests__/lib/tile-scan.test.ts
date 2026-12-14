import {
  parseTileScanResponse,
  scanTiles,
  sumTiles,
  TileScanError,
} from '@/lib/tile-scan';

describe('sumTiles', () => {
  it('adds both halves of every tile', () => {
    expect(
      sumTiles([
        [6, 4],
        [0, 0],
        [3, 2],
      ]),
    ).toBe(15);
  });

  it('returns 0 for no tiles', () => {
    expect(sumTiles([])).toBe(0);
  });
});

describe('parseTileScanResponse', () => {
  it('recomputes the total from the tiles', () => {
    expect(
      parseTileScanResponse({
        fichas: [
          [6, 6],
          [1, 2],
        ],
        total: 999,
      }),
    ).toEqual({
      tiles: [
        [6, 6],
        [1, 2],
      ],
      total: 15,
    });
  });

  it.each([
    [{ fichas: [[7, 1]] }],
    [{ fichas: [[-1, 1]] }],
    [{ fichas: [[1]] }],
    [{ fichas: 'nope' }],
    [null],
  ])('rejects invalid payload %j', (payload) => {
    expect(() => parseTileScanResponse(payload)).toThrow(TileScanError);
  });
});

describe('scanTiles', () => {
  const originalUrl = process.env.EXPO_PUBLIC_TILE_SCAN_URL;
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env.EXPO_PUBLIC_TILE_SCAN_URL = originalUrl;
    global.fetch = originalFetch;
  });

  it('fails with a config error when the URL is missing', async () => {
    delete process.env.EXPO_PUBLIC_TILE_SCAN_URL;
    await expect(scanTiles('abc')).rejects.toMatchObject({ kind: 'config' });
  });

  it('posts the image and parses the result', async () => {
    process.env.EXPO_PUBLIC_TILE_SCAN_URL = 'https://example.test/api/scan';
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ fichas: [[5, 4]], total: 9 }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(scanTiles('abc')).resolves.toEqual({
      tiles: [[5, 4]],
      total: 9,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://example.test/api/scan');
    expect(JSON.parse(init.body)).toEqual({
      image: 'abc',
      media_type: 'image/jpeg',
    });
  });

  it('maps HTTP errors to a server error', async () => {
    process.env.EXPO_PUBLIC_TILE_SCAN_URL = 'https://example.test/api/scan';
    global.fetch = jest
      .fn()
      .mockResolvedValue({ ok: false, status: 502 }) as unknown as typeof fetch;
    await expect(scanTiles('abc')).rejects.toMatchObject({ kind: 'server' });
  });

  it('maps fetch failures to a network error', async () => {
    process.env.EXPO_PUBLIC_TILE_SCAN_URL = 'https://example.test/api/scan';
    global.fetch = jest
      .fn()
      .mockRejectedValue(
        new TypeError('Network request failed'),
      ) as unknown as typeof fetch;
    await expect(scanTiles('abc')).rejects.toMatchObject({ kind: 'network' });
  });
});
