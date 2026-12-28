import { handle } from '../../server/app';
import type { Env } from '../../server/env';

/** Cloudflare Pages runs this for every address under /api; the rest of the site stays plain files. */
export const onRequest = ({ request, env }: { request: Request; env: Env }): Promise<Response> =>
  handle(request, env, { now: Date.now, fetch: (input, init) => fetch(input, init) });
