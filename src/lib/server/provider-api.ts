import { createHmac } from "node:crypto";
import { z } from "zod";
import { dateInTimeZone } from "@/lib/dates";
import { env } from "@/lib/env";
import { importActivity, importedActivityInput } from "@/lib/server/activity";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { saveWeight } from "@/lib/server/weight/store";

export const providers = ["strava", "withings"] as const;
export type Provider = (typeof providers)[number];
export type Tokens = {
  access: string;
  refresh: string;
  expiry: number;
  subject?: string;
  scope?: string;
};

const stravaToken = "https://www.strava.com/oauth/token";
const withingsApi = "https://wbsapi.withings.net";

const tokenShape = z.object({
  access_token: z.string().min(1).max(8192),
  refresh_token: z.string().min(1).max(8192),
  expires_in: z.int().positive(),
  expires_at: z.int().positive().optional(),
  scope: z.string().max(512).optional(),
  athlete: z.object({ id: z.int().positive() }).optional(),
  userid: z.union([z.int().positive(), z.string().regex(/^\d{1,32}$/)]).optional(),
});

export function providerConfig(provider: Provider) {
  const values =
    provider === "strava"
      ? {
          clientId: env.STRAVA_CLIENT_ID,
          secret: env.STRAVA_CLIENT_SECRET,
          scope: "activity:read_all",
          url: "https://www.strava.com/oauth/authorize",
        }
      : {
          clientId: env.WITHINGS_CLIENT_ID,
          secret: env.WITHINGS_CLIENT_SECRET,
          scope: "user.metrics",
          url: "https://account.withings.com/oauth2_user/authorize2",
        };
  if (!values.clientId || !values.secret || !env.BETTER_AUTH_URL) return null;
  return {
    ...values,
    clientId: values.clientId,
    secret: values.secret,
    callback: new URL(`/api/v1/integrations/${provider}/callback`, env.BETTER_AUTH_URL).href,
  };
}

async function remoteJson(url: string | URL, init: RequestInit) {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Provider request failed");
  return (await response.json()) as unknown;
}

function form(fields: Record<string, string>, token?: string): RequestInit {
  return {
    method: "POST",
    body: new URLSearchParams(fields),
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  };
}

async function withingsForm(path: string, fields: Record<string, string>, token?: string) {
  const result = z
    .object({ status: z.int(), body: z.unknown() })
    .parse(await remoteJson(withingsApi + path, form(fields, token)));
  if (result.status !== 0) throw new Error("Withings request failed");
  return result.body;
}

function signature(secret: string, ...args: string[]) {
  return createHmac("sha256", secret).update(args.join(",")).digest("hex");
}

export async function exchangeProviderToken(
  provider: Provider,
  value: string,
  refreshing: boolean,
): Promise<Tokens> {
  const config = providerConfig(provider);
  if (!config) throw new Error("Provider is disabled");
  const auth = {
    client_id: config.clientId,
    grant_type: refreshing ? "refresh_token" : "authorization_code",
    ...(refreshing ? { refresh_token: value } : { code: value }),
  };
  let body: unknown;
  if (provider === "strava") {
    body = await remoteJson(
      stravaToken,
      form({ ...auth, client_secret: config.secret, redirect_uri: config.callback }),
    );
  } else {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const { nonce } = z.object({ nonce: z.string().min(1).max(512) }).parse(
      await withingsForm("/v2/signature", {
        action: "getnonce",
        client_id: config.clientId,
        timestamp,
        signature: signature(config.secret, "getnonce", config.clientId, timestamp),
      }),
    );
    body = await withingsForm("/v2/oauth2", {
      ...auth,
      action: "requesttoken",
      nonce,
      redirect_uri: config.callback,
      signature: signature(config.secret, "requesttoken", config.clientId, nonce),
    });
  }
  const token = tokenShape.parse(body);
  const external = provider === "strava" ? token.athlete?.id : token.userid;
  return {
    access: token.access_token,
    refresh: token.refresh_token,
    expiry: token.expires_at ? token.expires_at * 1000 : Date.now() + token.expires_in * 1000,
    subject: external == null ? undefined : String(external),
    scope: token.scope,
  };
}

const stravaActivity = z.object({
  id: z.int().positive(),
  start_date: z.iso.datetime(),
  moving_time: z.int().positive(),
  sport_type: z.string().optional(),
  type: z.string().optional(),
  distance: z.number().nonnegative().optional(),
  average_heartrate: z.number().optional(),
  map: z.object({ summary_polyline: z.string().nullable().optional() }).nullable().optional(),
});
const rounded = (value: number) => Math.round(value * 100) / 100;

export function parseStravaActivity(input: unknown, timezone: string) {
  const parsed = stravaActivity.safeParse(input);
  if (!parsed.success) return null;
  const row = parsed.data;
  const sport = (row.sport_type ?? row.type ?? "").toLowerCase();
  const kind = /run/.test(sport)
    ? "run"
    : /walk|hike/.test(sport)
      ? "walk"
      : /ride|cycle/.test(sport)
        ? "cycle"
        : /swim/.test(sport)
          ? "swim"
          : /weighttraining/.test(sport)
            ? "strength"
            : "other";
  const values = {
    external_id: String(row.id),
    performed_on: dateInTimeZone(timezone, new Date(row.start_date)),
    kind,
    started_at: row.start_date,
    duration_min: Math.max(1, Math.round(row.moving_time / 60)),
    distance_km: row.distance === undefined ? undefined : rounded(row.distance / 1000),
    avg_hr: row.average_heartrate === undefined ? undefined : Math.round(row.average_heartrate),
  };
  const path = importedActivityInput.safeParse({
    ...values,
    route_polyline: row.map?.summary_polyline ?? null,
  });
  if (path.success) return path.data;
  const fallback = importedActivityInput.safeParse(values);
  return fallback.success ? fallback.data : null;
}

const withingsWeights = z.object({
  more: z.number().optional(),
  offset: z.number().optional(),
  measuregrps: z.array(
    z.object({
      date: z.int().positive(),
      measures: z.array(
        z.object({ type: z.int(), value: z.number(), unit: z.int().min(-10).max(10) }),
      ),
    }),
  ),
});

export function parseWithingsWeights(input: unknown, timezone: string) {
  const result = withingsWeights.parse(input);
  const weights = result.measuregrps.flatMap((row) => {
    const weight = row.measures.find((item) => item.type === 1);
    if (!weight) return [];
    const amount = rounded(weight.value * 10 ** weight.unit);
    return amount >= 20 && amount <= 500
      ? [{ day: dateInTimeZone(timezone, new Date(row.date * 1000)), amount, date: row.date }]
      : [];
  });
  return { weights, next: result.more ? result.offset : undefined };
}

export async function syncProvider(
  provider: Provider,
  userId: number,
  token: string,
  after: number,
) {
  const { profile, today } = await getTargetContext(userId);
  let applied = 0;
  if (provider === "strava") {
    for (let page = 1; page <= 4; page++) {
      const url = new URL("/api/v3/athlete/activities", "https://www.strava.com");
      url.search = new URLSearchParams({
        after: String(after),
        per_page: "100",
        page: String(page),
      }).toString();
      const batch = z
        .array(z.unknown())
        .parse(await remoteJson(url, { headers: { Authorization: `Bearer ${token}` } }));
      for (const raw of batch) {
        const activity = parseStravaActivity(raw, profile.timezone);
        if (!activity) continue;
        await importActivity(userId, provider, activity);
        applied++;
      }
      if (batch.length < 100) break;
    }
  } else {
    const latest = new Map<string, { amount: number; date: number }>();
    let offset = 0;
    for (let page = 0; page < 4; page++) {
      const data = await withingsForm(
        "/v2/measure",
        {
          action: "getmeas",
          meastype: "1",
          category: "1",
          lastupdate: String(after),
          offset: String(offset),
        },
        token,
      );
      const { weights, next } = parseWithingsWeights(data, profile.timezone);
      for (const row of weights) {
        if ((latest.get(row.day)?.date ?? 0) < row.date) latest.set(row.day, row);
      }
      if (!next || next <= offset) break;
      offset = next;
    }
    for (const [day, value] of latest) {
      if (
        await saveWeight(
          userId,
          { measured_on: day, weight_kg: value.amount, note: null },
          today,
          "health",
        )
      )
        applied++;
    }
  }
  return applied;
}
