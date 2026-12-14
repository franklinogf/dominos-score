import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

/**
 * POST /api/scan-tiles
 * Body: { image: string (base64 JPEG), media_type?: 'image/jpeg' | 'image/png' }
 * Returns: { fichas: [[a, b], ...], total }
 *
 * Runs on EAS Hosting. ANTHROPIC_API_KEY is an EAS environment variable with
 * "sensitive" visibility and no EXPO_PUBLIC_ prefix, so it never ships inside
 * the app bundle.
 */

const MAX_BASE64_LENGTH = 8 * 1024 * 1024; // ~6 MB image

const requestSchema = z.object({
  image: z.string().min(1).max(MAX_BASE64_LENGTH),
  media_type: z.enum(['image/jpeg', 'image/png']).default('image/jpeg'),
});

const TileResultSchema = z.object({
  fichas: z
    .array(
      z.object({
        a: z.number().int().min(0).max(6),
        b: z.number().int().min(0).max(6),
      }),
    )
    .describe('Every domino tile visible in the photo'),
});

const SYSTEM_PROMPT = `You count the pips on domino tiles in a photo, for a double-six domino score keeper.
For every tile that is visible, report the number of pips on each half (0 to 6). A blank half is 0.
Count each physical tile once, including tiles that are partly cut off if both halves are readable.
Ignore anything that is not a domino tile. If there are no tiles, return an empty list.`;

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'server_not_configured' }, { status: 500 });
  }

  let body: z.infer<typeof requestSchema>;
  try {
    body = requestSchema.parse(await request.json());
  } catch {
    return Response.json({ error: 'invalid_request' }, { status: 400 });
  }

  try {
    const response = await getClient().beta.messages.parse({
      model: 'claude-opus-5-5',
      // If a safety classifier declines, the API retries on a fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      max_tokens: 4096,
      output_config: {
        effort: 'low',
        format: betaZodOutputFormat(TileResultSchema),
      },
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: body.media_type,
                data: body.image,
              },
            },
            { type: 'text', text: 'Read the domino tiles in this photo.' },
          ],
        },
      ],
    });

    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      return Response.json({ error: 'unreadable' }, { status: 422 });
    }

    const fichas = response.parsed_output.fichas.map(
      ({ a, b }) => [a, b] as const,
    );
    const total = fichas.reduce((acc, [a, b]) => acc + a + b, 0);
    return Response.json({ fichas, total });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json({ error: 'rate_limited' }, { status: 429 });
    }
    if (error instanceof Anthropic.APIError) {
      console.error('Anthropic API error', error.status, error.message);
      return Response.json({ error: 'upstream_error' }, { status: 502 });
    }
    console.error('scan-tiles failed', error);
    return Response.json({ error: 'internal_error' }, { status: 500 });
  }
}
