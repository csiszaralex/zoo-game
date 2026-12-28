import { SESSION_MS, accountOf, deleteAccount, signIn, signOut } from './accounts';
import { SESSION_COOKIE, SIGN_IN_COOKIE, cookie, readCookie } from './cookies';
import { isReady, type Env, type Outside, type ReadyEnv } from './env';
import { googleId, googlePage, newSignIn, type SignIn } from './google';

/** How long a player may stay at Google's page, in seconds. */
const SIGN_IN_SECONDS = 600;

/** What GET /api/me tells the game: `available` is false until accounts are set up. */
export type Me = { available: false } | { available: true; account: { createdAt: number } | null };

function json(body: unknown, status = 200, cookies: readonly string[] = []): Response {
  const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(body), { status, headers });
}

function redirect(to: string, cookies: readonly string[]): Response {
  const headers = new Headers({ Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(null, { status: 302, headers });
}

/** The sign-in the cookie holds, or null when there is none (it ran out, or the link was opened elsewhere). */
function pendingSignIn(request: Request): SignIn | null {
  const [state, nonce, verifier] = readCookie(request, SIGN_IN_COOKIE)?.split('.') ?? [];
  return state && nonce && verifier ? { state, nonce, verifier } : null;
}

async function startSignIn(env: ReadyEnv, origin: string): Promise<Response> {
  const s = newSignIn();
  return redirect(await googlePage(env, origin, s), [cookie(SIGN_IN_COOKIE, `${s.state}.${s.nonce}.${s.verifier}`, SIGN_IN_SECONDS)]);
}

/** Google sent the player back: into the game, signed in or told that it did not work (`?login=`). */
async function finishSignIn(request: Request, env: ReadyEnv, url: URL, outside: Outside): Promise<Response> {
  const done = cookie(SIGN_IN_COOKIE, '', 0);
  const pending = pendingSignIn(request);
  const code = url.searchParams.get('code');
  // Without a code the player turned back at Google.
  if (!code) return redirect('/?login=cancelled', [done]);
  if (!pending || url.searchParams.get('state') !== pending.state) return redirect('/?login=failed', [done]);
  try {
    const token = await signIn(env.DB, await googleId(env, url.origin, pending, code, outside), outside.now());
    return redirect('/?login=done', [done, cookie(SESSION_COOKIE, token, SESSION_MS / 1000)]);
  } catch (err) {
    console.error('Signing in failed', err);
    return redirect('/?login=failed', [done]);
  }
}

/** Answers every request under /api. */
export async function handle(request: Request, env: Env, outside: Outside): Promise<Response> {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  if (!isReady(env)) return route === 'GET /api/me' ? json({ available: false } satisfies Me) : json({ error: 'unavailable' }, 503);
  // Only the game's own page may change anything (SameSite keeps the cookie from other sites' forms as well).
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) return json({ error: 'forbidden' }, 403);

  if (route === 'GET /api/auth/login') return startSignIn(env, url.origin);
  if (route === 'GET /api/auth/callback') return finishSignIn(request, env, url, outside);

  const token = readCookie(request, SESSION_COOKIE);
  const gone = cookie(SESSION_COOKIE, '', 0);
  if (route === 'POST /api/auth/logout') {
    if (token) await signOut(env.DB, token);
    return json({}, 200, [gone]);
  }
  const account = token ? await accountOf(env.DB, token, outside.now()) : null;
  if (route === 'GET /api/me') return json({ available: true, account: account && { createdAt: account.createdAt } } satisfies Me, 200, token && !account ? [gone] : []);
  if (route === 'DELETE /api/account') {
    if (!account) return json({ error: 'signedOut' }, 401);
    await deleteAccount(env.DB, account.id);
    return json({}, 200, [gone]);
  }
  return json({ error: 'notFound' }, 404);
}
