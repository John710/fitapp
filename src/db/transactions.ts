import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { type DB, db, dialect } from "./index";

type Statement = {
  get?: () => unknown;
  all?: () => unknown;
  run?: () => unknown;
  returning?: (fields: Record<string, AnySQLiteColumn>) => Statement;
  $returningId?: () => Promise<{ id: number }[]>;
} & PromiseLike<unknown>;

type Step = {
  kind: "rows" | "write" | "insertId";
  build: (tx: DB) => unknown;
  id?: AnySQLiteColumn;
};

export const rows = (build: Step["build"]): Step => ({ kind: "rows", build });
export const write = (build: Step["build"]): Step => ({ kind: "write", build });
export const insertId = (id: AnySQLiteColumn, build: Step["build"]): Step => ({
  kind: "insertId",
  build,
  id,
});

function insertedId(result: unknown) {
  const { id } = (result ?? {}) as { id?: number };
  if (!id) throw new Error("Missing generated row ID");
  return id;
}

/**
 * Workflows use the same Drizzle builders on all three engines. SQLite runs the
 * whole generator synchronously because its transaction closes on callback return.
 */
export async function transaction<T>(workflow: () => Generator<Step, T, unknown>): Promise<T> {
  if (dialect === "sqlite") {
    return db.transaction((tx) => {
      const state = workflow();
      let step = state.next();
      while (!step.done) {
        const { kind, id, build } = step.value;
        const query = build(tx) as Statement;
        const result =
          kind === "rows"
            ? query.all?.()
            : kind === "write"
              ? query.run?.()
              : insertedId(id && query.returning?.({ id }).get?.());
        step = state.next(result);
      }
      return step.value;
    });
  }
  const asyncDb = db as unknown as { transaction<R>(callback: (tx: DB) => Promise<R>): Promise<R> };
  return asyncDb.transaction(async (tx) => {
    const state = workflow();
    let step = state.next();
    while (!step.done) {
      const { kind, id, build } = step.value;
      const query = build(tx) as Statement;
      let result: unknown;
      if (kind !== "insertId") result = await query;
      else if (dialect === "mysql") result = insertedId((await query.$returningId?.())?.[0]);
      else result = insertedId(((await (id ? query.returning?.({ id }) : null)) as unknown[])?.[0]);
      step = state.next(result);
    }
    return step.value;
  });
}
