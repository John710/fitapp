import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema } from "@/db/index";
import { decrypt, encrypt } from "@/lib/crypto";
import { parseTimestamp, utcTimestamp } from "@/lib/dates";
import { withDbLock } from "@/lib/db-lock";
import {
  exchangeProviderToken,
  type Provider,
  providerConfig,
  providers,
  syncProvider,
  type Tokens,
} from "./provider-api";

const { integrationConnections: connections, integrationOauthStates: states } = schema;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const key = (userId: number, provider: Provider) => `fitapp:connection:${provider}:${userId}`;
const own = (userId: number, provider: Provider) =>
  and(eq(connections.userId, userId), eq(connections.provider, provider));

export async function listIntegrations(userId: number) {
  const rows = await db
    .select({
      provider: connections.provider,
      last_sync_at: connections.lastSyncAt,
      last_error: connections.lastError,
    })
    .from(connections)
    .where(eq(connections.userId, userId));
  return providers.map((provider) => {
    const row = rows.find((item) => item.provider === provider);
    return {
      provider,
      configured: Boolean(providerConfig(provider)),
      connected: Boolean(row),
      last_sync_at: row?.last_sync_at ?? null,
      last_error: row?.last_error ?? null,
    };
  });
}

export async function startIntegration(userId: number, provider: Provider) {
  const config = providerConfig(provider);
  if (!config) return null;
  const state = randomBytes(32).toString("base64url");
  await db.delete(states).where(lt(states.expiresAt, utcTimestamp()));
  const expiresAt = utcTimestamp(new Date(Date.now() + 10 * 60_000));
  await db.insert(states).values({ state: hash(state), userId, provider, expiresAt });
  const url = new URL(config.url);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    redirect_uri: config.callback,
    scope: config.scope,
    state,
  }).toString();
  return { url: url.href };
}

function secretFields(tokens: Tokens) {
  return {
    accessTokenEncrypted: encrypt(tokens.access) ?? "",
    refreshTokenEncrypted: encrypt(tokens.refresh) ?? "",
    expiresAt: utcTimestamp(new Date(tokens.expiry)),
    scopes: tokens.scope,
  };
}

export async function completeIntegration(
  userId: number,
  provider: Provider,
  state: string,
  code: string,
  scope?: string,
) {
  const config = providerConfig(provider);
  if (!config || !/^[\w-]{43}$/.test(state) || !code || code.length > 2000) return false;
  return withDbLock(key(userId, provider), async () => {
    const filter = and(
      eq(states.state, hash(state)),
      eq(states.userId, userId),
      eq(states.provider, provider),
      gt(states.expiresAt, utcTimestamp()),
    );
    const [active] = await db.select({ state: states.state }).from(states).where(filter);
    if (!active) return false;
    await db.delete(states).where(filter);
    if (provider === "strava" && !(scope ?? "").split(",").includes(config.scope)) return false;
    const tokens = await exchangeProviderToken(provider, code, false);
    if (!tokens.subject) return false;
    const [existing] = await db
      .select({ id: connections.userId })
      .from(connections)
      .where(own(userId, provider));
    const set = {
      ...secretFields({ ...tokens, scope: tokens.scope ?? scope }),
      externalUserId: tokens.subject,
      connectedAt: utcTimestamp(),
      lastSyncAt: null,
      lastError: null,
    };
    if (existing) await db.update(connections).set(set).where(own(userId, provider));
    else await db.insert(connections).values({ ...set, userId, provider });
    return true;
  });
}

export async function removeIntegration(userId: number, provider: Provider) {
  await withDbLock(key(userId, provider), async () => {
    await db.delete(connections).where(own(userId, provider));
    await db.delete(states).where(and(eq(states.userId, userId), eq(states.provider, provider)));
  });
}

export async function syncIntegration(userId: number, provider: Provider) {
  if (!providerConfig(provider)) return null;
  return withDbLock(key(userId, provider), async () => {
    const [row] = await db.select().from(connections).where(own(userId, provider));
    if (!row) return null;
    const now = new Date();
    const last = row.lastSyncAt ? parseTimestamp(row.lastSyncAt).getTime() : 0;
    if (last && now.getTime() - last < 30_000) return { status: "recent" };
    try {
      let access = decrypt(row.accessTokenEncrypted);
      const refresh = decrypt(row.refreshTokenEncrypted);
      if (!access || !refresh) throw new Error("Missing provider credentials");
      if (parseTimestamp(row.expiresAt).getTime() < now.getTime() + 60_000) {
        const updated = await exchangeProviderToken(provider, refresh, true);
        if (updated.subject && updated.subject !== row.externalUserId)
          throw new Error("Provider user mismatch");
        await db.update(connections).set(secretFields(updated)).where(own(userId, provider));
        access = updated.access;
      }
      const after = Math.floor(
        (last ? last - 48 * 3600_000 : now.getTime() - 90 * 86400_000) / 1000,
      );
      const imported = await syncProvider(provider, userId, access, after);
      await db
        .update(connections)
        .set({ lastSyncAt: utcTimestamp(now), lastError: null })
        .where(own(userId, provider));
      return { status: "ok", imported };
    } catch {
      await db.update(connections).set({ lastError: "sync_failed" }).where(own(userId, provider));
      return { status: "failed" };
    }
  });
}

export async function syncAllIntegrations() {
  const rows = await db
    .select({ id: connections.userId, provider: connections.provider })
    .from(connections);
  for (const row of rows) {
    const provider = providers.find((value) => value === row.provider);
    if (provider) await syncIntegration(row.id, provider);
  }
}
