import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Database, Statement } from './env';

const MIGRATIONS = 'migrations';

interface LocalStatement extends Statement {
  runNow(): void;
}

/** A D1 database on this computer: SQLite with the migrations run, in memory for the tests or in a file (tools/accountServer.ts). */
export function localDb(file = ':memory:'): Database & { sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(file);
  // As D1 does.
  sqlite.exec('PRAGMA foreign_keys = ON');
  const migrations = readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort();
  const { user_version: done } = sqlite.prepare('PRAGMA user_version').get() as { user_version: number };
  for (const name of migrations.slice(done)) sqlite.exec(readFileSync(`${MIGRATIONS}/${name}`, 'utf8'));
  sqlite.exec(`PRAGMA user_version = ${migrations.length}`);
  const statement = (sql: string, values: SQLInputValue[]): LocalStatement => ({
    bind: (...v) => statement(sql, v),
    first: async <T>() => (sqlite.prepare(sql).get(...values) as T | undefined) ?? null,
    run: async () => void sqlite.prepare(sql).run(...values),
    runNow: () => void sqlite.prepare(sql).run(...values),
  });
  return {
    sqlite,
    prepare: (sql) => statement(sql, []),
    batch: async (statements) => {
      sqlite.exec('BEGIN');
      try {
        for (const s of statements) (s as LocalStatement).runNow();
        sqlite.exec('COMMIT');
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}
