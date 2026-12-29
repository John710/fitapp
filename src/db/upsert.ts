import type {
  AnySQLiteColumn,
  SQLiteInsertValue,
  SQLiteTable,
  SQLiteUpdateSetSource,
} from "drizzle-orm/sqlite-core";
import { db, dialect } from "./index";

/** The active tables follow the same shape. Only MySQL uses different conflict syntax. */
export function upsert<T extends SQLiteTable>(
  table: T,
  values: SQLiteInsertValue<T>,
  target: AnySQLiteColumn[],
  set: SQLiteUpdateSetSource<T>,
) {
  const insert = db.insert(table).values(values);
  if (dialect === "mysql") {
    const query = insert as unknown as {
      onDuplicateKeyUpdate(config: { set: SQLiteUpdateSetSource<T> }): Promise<unknown> & {
        toSQL(): { sql: string; params: unknown[] };
      };
    };
    return query.onDuplicateKeyUpdate({ set });
  }
  return insert.onConflictDoUpdate({ target, set });
}
