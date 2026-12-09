// A D1-shaped wrapper over node:sqlite: tests use it in memory, the local server on a file (#373).
import { DatabaseSync } from 'node:sqlite';
import type { D1Like, D1Stmt } from './trip-data.ts';

export function fakeD1(file = ':memory:'): D1Like {
  const sqlite = new DatabaseSync(file);
  const stmt = (sql: string, values: unknown[] = []): D1Stmt => ({
    bind: (...v) => stmt(sql, v),
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...(values as never[])) as T[] }),
    first: async <T>() =>
      (sqlite.prepare(sql).get(...(values as never[])) as T | undefined) ?? null,
    run: async () => sqlite.prepare(sql).run(...(values as never[])),
  });
  return {
    prepare: (sql) => stmt(sql),
    batch: async (stmts) => Promise.all(stmts.map((s) => s.run())),
  };
}
