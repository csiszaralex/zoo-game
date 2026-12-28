/** The part of Cloudflare's D1 database that the server uses. */
export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}
export interface Database {
  prepare(sql: string): Statement;
  /** Runs all of them in one transaction. */
  batch(statements: Statement[]): Promise<unknown>;
}

/** What the project's settings give the server; any of them is missing until accounts are set up. */
export interface Env {
  DB?: Database;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

export interface ReadyEnv extends Env {
  DB: Database;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
}

/** Whether accounts are set up; without them the game runs as it always has. */
export const isReady = (env: Env): env is ReadyEnv => Boolean(env.DB && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** What the server takes from outside, so a test can give its own. */
export interface Outside {
  now(): number;
  fetch: typeof fetch;
}
