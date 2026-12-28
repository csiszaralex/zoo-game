import { existsSync, mkdirSync } from 'node:fs';
import { Readable } from 'node:stream';
import { loadEnvFile } from 'node:process';
import { preview } from 'vite';
import { handle } from '../server/app';
import { localDb } from '../server/localDb';

// The finished build with its account server on this computer, to try signing in with the test client of Google:
//   pnpm account-server
// GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET come from .dev.vars (never committed), the accounts go to .wrangler/accounts.db.

/** The return address listed at the test client has this port. */
const PORT = 8788;
const KEYS = '.dev.vars';
const FOLDER = '.wrangler';

if (existsSync(KEYS)) loadEnvFile(KEYS);
else console.log(`There is no ${KEYS}, so the game runs without accounts.`);
mkdirSync(FOLDER, { recursive: true });
const env = { DB: localDb(`${FOLDER}/accounts.db`), GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET };

const server = await preview({
  preview: { port: PORT, strictPort: true },
  plugins: [
    {
      name: 'account-server',
      configurePreviewServer({ middlewares }) {
        middlewares.use((req, res, next) => {
          if (!req.url?.startsWith('/api/')) return next();
          const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : (Readable.toWeb(req) as ReadableStream);
          const headers = Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : []));
          const request = new Request(`http://localhost:${PORT}${req.url}`, { method: req.method, headers, body, duplex: 'half' } as RequestInit);
          handle(request, env, { now: Date.now, fetch })
            .then(async (answer) => {
              res.statusCode = answer.status;
              for (const [k, v] of answer.headers) if (k !== 'set-cookie') res.setHeader(k, v);
              const cookies = answer.headers.getSetCookie();
              if (cookies.length > 0) res.setHeader('Set-Cookie', cookies);
              res.end(Buffer.from(await answer.arrayBuffer()));
            })
            .catch(next);
        });
      },
    },
  ],
});
server.printUrls();
