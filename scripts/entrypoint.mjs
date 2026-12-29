/**
 * Container entrypoint.
 *
 * Guarantees the app starts "out of the box" after a git clone:
 *  - if BETTER_AUTH_SECRET and ENCRYPTION_KEY are not set, generates and
 *    stores them in the data
 *    directory (they survive restarts, ./data is in a volume);
 *  - applies migrations;
 *  - starts the server.
 *
 * Run: node scripts/entrypoint.mjs
 */

import { randomBytes } from "node:crypto";
import path from "node:path";
import { parsePositiveInteger } from "../src/lib/env-parsers.mjs";
import {
  ensurePersistedSecret,
  loadSecretFiles,
  requireWritableDatabase,
  requireWritableDirectory,
} from "./runtime-env.mjs";
import { startApplication } from "./runtime-start.mjs";

loadSecretFiles([
  "AUTH_SMTP_URL",
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "ENCRYPTION_KEY",
  "OIDC_CLIENT_SECRET",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_WEBHOOK_SECRET",
  "STRAVA_CLIENT_SECRET",
  "WITHINGS_CLIENT_SECRET",
]);

// Validate before generating secrets, migrating a database or starting Next's standalone server.
process.env.PORT = String(parsePositiveInteger(process.env.PORT, 6254, "PORT", 65535));

const databaseUrl = process.env.DATABASE_URL ?? "file:./data/fitapp.db";
const isSqlite = !/^(postgres|postgresql|mysql):\/\//.test(databaseUrl);

function resolveDbFile(url) {
  const file = url.replace(/^file:/, "");
  return path.isAbsolute(file) ? file : path.resolve(process.cwd(), file);
}

// The generated secrets live in the data directory whatever the database is: for
// sqlite it is the database file's folder, for pg/mysql DATA_DIR or ./data.
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.cwd(), process.env.DATA_DIR)
  : isSqlite
    ? path.dirname(resolveDbFile(databaseUrl))
    : path.resolve(process.cwd(), "data");
requireWritableDirectory(dataDir);
if (isSqlite) requireWritableDatabase(resolveDbFile(databaseUrl));

ensurePersistedSecret("BETTER_AUTH_SECRET", ".better-auth-secret", dataDir, () =>
  randomBytes(32).toString("base64"),
);
ensurePersistedSecret("ENCRYPTION_KEY", ".encryption-key", dataDir, () =>
  randomBytes(32).toString("hex"),
);

if (
  process.env.TELEGRAM_BOT_TOKEN?.trim() &&
  /^[A-Za-z0-9_]{5,32}$/.test(process.env.TELEGRAM_BOT_USERNAME?.trim() ?? "") &&
  !process.env.TELEGRAM_WEBHOOK_SECRET?.trim()
) {
  process.env.NEXT_MANUAL_SIG_HANDLE = "1";
}

startApplication(path.join(import.meta.dirname, "migrate.mjs"));
