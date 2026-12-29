/**
 * FitApp — the public liveness probe (the suite contract: `GET /health`
 * answers `{status:"ok"}`; a database that does not answer flips it to a
 * 503). It reports only whether the database answers.
 */
import { sql } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { schema } from "../../db/schema.ts";

export async function checkHealth(): Promise<"ok" | "error"> {
  try {
    // Any cheap round-trip proves the database is there; users is the
    // always-existing table every install has.
    await db.select({ one: sql`1` }).from(schema.users).limit(1);
    return "ok";
  } catch {
    return "error";
  }
}
