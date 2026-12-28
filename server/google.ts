import type { Outside, ReadyEnv } from './env';
import { claimsOf, randomToken, sha256 } from './tokens';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS: readonly unknown[] = ['https://accounts.google.com', 'accounts.google.com'];

/** What one sign-in must bring back: kept in a cookie while the player is at Google. */
export interface SignIn {
  state: string;
  nonce: string;
  verifier: string;
}

export const newSignIn = (): SignIn => ({ state: randomToken(), nonce: randomToken(), verifier: randomToken() });

/** Where Google sends the player back; it must be listed at the OAuth client. */
const returnTo = (origin: string): string => `${origin}/api/auth/callback`;

/** Google's page for this sign-in. It asks for the bare identity: neither the name nor the address. */
export async function googlePage(env: ReadyEnv, origin: string, signIn: SignIn): Promise<string> {
  const query = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: returnTo(origin),
    response_type: 'code',
    scope: 'openid',
    state: signIn.state,
    nonce: signIn.nonce,
    code_challenge: await sha256(signIn.verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return `${AUTH_URL}?${query}`;
}

/** Changes the code Google sent back for the person's id at Google (`sub`). Throws when anything about it is wrong. */
export async function googleId(env: ReadyEnv, origin: string, signIn: SignIn, code: string, outside: Outside): Promise<string> {
  const response = await outside.fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: returnTo(origin),
      grant_type: 'authorization_code',
      code,
      code_verifier: signIn.verifier,
    }),
  });
  if (!response.ok) throw new Error(`Google refused the code: ${response.status}`);
  const { id_token: idToken } = (await response.json()) as { id_token?: unknown };
  if (typeof idToken !== 'string') throw new Error('Google sent no id token');
  // The token comes straight from Google over https, so its signature needs no check (OpenID Connect Core 3.1.3.7).
  const claims = claimsOf(idToken);
  if (!ISSUERS.includes(claims.iss)) throw new Error('the id token has another issuer');
  if (claims.aud !== env.GOOGLE_CLIENT_ID) throw new Error('the id token is for another client');
  if (claims.nonce !== signIn.nonce) throw new Error('the id token is of another sign-in');
  if (typeof claims.exp !== 'number' || claims.exp * 1000 <= outside.now()) throw new Error('the id token has expired');
  if (typeof claims.sub !== 'string' || claims.sub === '') throw new Error('the id token names nobody');
  return claims.sub;
}
