import { z } from 'zod';

export type Tile = [number, number];

const pip = z.number().int().min(0).max(6);

const tileScanResponseSchema = z.object({
  fichas: z.array(z.tuple([pip, pip])),
  total: z.number().optional(),
});

export class TileScanError extends Error {
  constructor(
    message: string,
    public readonly kind: 'config' | 'network' | 'server' | 'invalid',
  ) {
    super(message);
    this.name = 'TileScanError';
  }
}

export function sumTiles(tiles: Tile[]): number {
  return tiles.reduce((acc, [a, b]) => acc + a + b, 0);
}

/**
 * Validates the backend response. The total is always recomputed from the
 * tiles so the UI never shows a sum that disagrees with the breakdown.
 */
export function parseTileScanResponse(data: unknown): {
  tiles: Tile[];
  total: number;
} {
  const parsed = tileScanResponseSchema.safeParse(data);
  if (!parsed.success) {
    throw new TileScanError('Invalid response from tile scan API', 'invalid');
  }
  const tiles = parsed.data.fichas.map(([a, b]) => [a, b] as Tile);
  return { tiles, total: sumTiles(tiles) };
}

export function getTileScanUrl(): string | undefined {
  const url = process.env.EXPO_PUBLIC_TILE_SCAN_URL;
  return url && url.trim() !== '' ? url.trim() : undefined;
}

/**
 * Sends a base64 JPEG to the backend, which asks a vision model to read the
 * domino tiles. The AI provider key lives only on the backend.
 */
export async function scanTiles(
  base64Image: string,
  options: { signal?: AbortSignal } = {},
): Promise<{ tiles: Tile[]; total: number }> {
  const url = getTileScanUrl();
  if (!url) {
    throw new TileScanError('EXPO_PUBLIC_TILE_SCAN_URL is not set', 'config');
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ image: base64Image, media_type: 'image/jpeg' }),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new TileScanError('Network request failed', 'network');
  }

  if (!response.ok) {
    throw new TileScanError(`Server responded ${response.status}`, 'server');
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new TileScanError('Response is not JSON', 'invalid');
  }
  return parseTileScanResponse(json);
}
