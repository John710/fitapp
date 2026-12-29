import { eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db/index";
import { upsert } from "@/db/upsert";
import { decrypt, encrypt } from "@/lib/crypto";
import { dateInTimeZone, utcTimestamp } from "@/lib/dates";
import { withDbLock } from "@/lib/db-lock";
import { env } from "@/lib/env";
import {
  dailyHaFields,
  type HaField,
  type HaSensorOption,
  type HaSensors,
  haFields,
} from "@/lib/home-assistant-fields";
import { dailyHealthInput, saveDailyHealthMetric } from "@/lib/server/health-metrics";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";

import { saveSleep } from "@/lib/server/wellbeing/checkins";

const table = schema.homeAssistantConnections;
export const haEntity = z
  .string()
  .trim()
  .max(191)
  .regex(/^sensor\.[a-z0-9_]+$/);
const entityState = z.object({
  entity_id: haEntity,
  state: z.string(),
  last_updated: z.iso.datetime({ offset: true }),
  attributes: z
    .object({
      unit_of_measurement: z.string().optional(),
      friendly_name: z.string().max(250).optional(),
    })
    .default({}),
});

type Failure = "disabled" | "credentials" | "sensor" | "stale" | "unavailable";
export class HomeAssistantError extends Error {
  readonly reason: Failure;

  constructor(reason: Failure) {
    super(reason);
    this.reason = reason;
  }
}

// The destination is instance configuration. Account input only selects a sensor and token.
async function haJson(path: string, token: string): Promise<unknown> {
  if (!env.HOME_ASSISTANT_URL) throw new HomeAssistantError("disabled");
  let response: Response;
  try {
    response = await fetch(new URL(path, env.HOME_ASSISTANT_URL), {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new HomeAssistantError("unavailable");
  }
  if (response.status === 401 || response.status === 403) {
    throw new HomeAssistantError("credentials");
  }
  if (response.status === 404) throw new HomeAssistantError("sensor");
  if (!response.ok) throw new HomeAssistantError("unavailable");
  try {
    return await response.json();
  } catch {
    throw new HomeAssistantError("unavailable");
  }
}

async function connection(userId: number) {
  const [row] = await db.select().from(table).where(eq(table.userId, userId));
  return row;
}

export async function homeAssistantState(userId: number) {
  const row = await connection(userId);
  return {
    enabled: Boolean(env.HOME_ASSISTANT_URL),
    tokenSaved: Boolean(decrypt(row?.tokenEncrypted)),
    sensors: row && row.sensors !== "{}" ? readSettings(row.sensors) : null,
    lastSyncAt: row?.lastSyncAt ?? null,
    lastError: row?.lastError ?? null,
  };
}

async function tokenFor(userId: number, supplied?: string) {
  const token = supplied ?? decrypt((await connection(userId))?.tokenEncrypted);
  if (!token) throw new HomeAssistantError("credentials");
  return token;
}

const storedSensors = z
  .partialRecord(z.enum(haFields), haEntity)
  .refine((value) => Boolean(value.sleep_duration) === Boolean(value.sleep_end));

export const haSensorsInput = storedSensors.refine((value) => Object.keys(value).length > 0);

function readSettings(value: string): HaSensors {
  return storedSensors.parse(JSON.parse(value));
}

const units: Record<HaField, readonly string[]> = {
  steps: ["steps", "step", "шаги", "шагов"],
  active_kcal: ["kcal"],
  total_kcal: ["kcal"],
  resting_hr: ["bpm", "beats/min", "уд/мин"],
  stress_avg: ["%", "score", ""],
  spo2_avg: ["%"],
  sleep_duration: ["min", "minute", "minutes", "мин"],
  sleep_end: [""],
};

function matchesMetric(field: HaField, entity: z.infer<typeof entityState>) {
  const unit = entity.attributes.unit_of_measurement?.toLowerCase() ?? "";
  if (field === "steps" && !unit) return /(?:^|[._])steps(?:_|$)/.test(entity.entity_id);
  if (field === "stress_avg")
    return /(?:^|[._])stress(?:_|$)/.test(entity.entity_id) && units[field].includes(unit);
  if (field === "sleep_end")
    return z.iso.datetime({ offset: true }).safeParse(entity.state).success;
  return units[field].includes(unit);
}

const sensorKinds: readonly [RegExp, NonNullable<HaSensorOption["kind"]>][] = [
  [/_daily_steps$/, "dailySteps"],
  [/_steps_sensor$/, "stepsSinceRestart"],
  [/_total_active_calories_burned$/, "dailyActiveCalories"],
  [/_active_calories_burned$/, "lastActiveCalories"],
  [/_total_calories_burned$/, "dailyTotalCalories"],
  [/_resting_heart_rate$/, "restingHeartRate"],
  [/_heart_rate$/, "heartRate"],
  [/_stress(?:_avg)?$/, "dailyStress"],
  [/_oxygen_saturation$/, "oxygenSaturation"],
  [/_sleep_duration$/, "sleepDuration"],
  [/_sleep_end$/, "sleepEnd"],
];
const preferredKind: Record<HaField, HaSensorOption["kind"]> = {
  steps: "dailySteps",
  active_kcal: "dailyActiveCalories",
  total_kcal: "dailyTotalCalories",
  resting_hr: "restingHeartRate",
  stress_avg: "dailyStress",
  spo2_avg: "oxygenSaturation",
  sleep_duration: "sleepDuration",
  sleep_end: "sleepEnd",
};

export async function homeAssistantSensors(userId: number, supplied?: string) {
  const data = await haJson("/api/states", await tokenFor(userId, supplied));
  if (!Array.isArray(data)) throw new HomeAssistantError("unavailable");
  const entities = data.flatMap((item) => {
    const parsed = entityState.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
  return Object.fromEntries(
    haFields.map((field) => [
      field,
      entities
        .filter((entity) => matchesMetric(field, entity))
        .map(({ entity_id: id, attributes, state }) => ({
          id,
          name: attributes.friendly_name ?? null,
          kind: sensorKinds.find(([pattern]) => pattern.test(id))?.[1] ?? null,
          available: !["unknown", "unavailable"].includes(state),
        }))
        .sort(
          (a, b) =>
            Number(b.available) - Number(a.available) ||
            Number(b.kind === preferredKind[field]) - Number(a.kind === preferredKind[field]) ||
            a.id.localeCompare(b.id),
        )
        .slice(0, 100),
    ]),
  );
}

async function readSensor(field: HaField, id: string, token: string) {
  const parsed = entityState.safeParse(await haJson(`/api/states/${id}`, token));
  if (!parsed.success || parsed.data.entity_id !== id || !matchesMetric(field, parsed.data)) {
    throw new HomeAssistantError("sensor");
  }
  return parsed.data;
}

function configuredSensors(sensors: HaSensors) {
  return haFields.flatMap((field) => {
    const id = sensors[field];
    return id ? [{ field, id }] : [];
  });
}

const lockKey = (userId: number) => `home-assistant:${userId}`;

export async function saveHomeAssistantToken(userId: number, token: string) {
  await withDbLock(lockKey(userId), async () => {
    await haJson("/api/", token);
    const tokenEncrypted = encrypt(token);
    if (!tokenEncrypted) throw new HomeAssistantError("credentials");
    await upsert(table, { userId, tokenEncrypted, sensors: "{}" }, [table.userId], {
      tokenEncrypted,
      lastError: null,
    });
  });
}

export async function connectHomeAssistant(userId: number, sensors: HaSensors, supplied?: string) {
  await withDbLock(lockKey(userId), async () => {
    const token = await tokenFor(userId, supplied);
    await Promise.all(
      configuredSensors(sensors).map(({ field, id }) => readSensor(field, id, token)),
    );
    const tokenEncrypted = encrypt(token);
    if (!tokenEncrypted) throw new HomeAssistantError("credentials");
    const values = {
      sensors: JSON.stringify(sensors),
      tokenEncrypted,
      lastSyncAt: null,
      lastError: null,
    };
    await upsert(table, { userId, ...values }, [table.userId], values);
  });
}

export async function disconnectHomeAssistant(userId: number) {
  await withDbLock(lockKey(userId), async () => {
    await db.delete(table).where(eq(table.userId, userId));
  });
}

export async function syncHomeAssistant(userId: number) {
  return withDbLock(lockKey(userId), async () => {
    const row = await connection(userId);
    if (!row) throw new HomeAssistantError("credentials");
    if (row.sensors === "{}") throw new HomeAssistantError("sensor");
    try {
      const token = decrypt(row.tokenEncrypted);
      if (!token) throw new HomeAssistantError("credentials");
      const {
        today,
        profile: { timezone },
      } = await getTargetContext(userId);
      const inputs = configuredSensors(readSettings(row.sensors));
      const failures: Failure[] = [];
      const readings = new Map<HaField, z.infer<typeof entityState>>();
      await Promise.all(
        inputs.map(async ({ field, id }) => {
          try {
            readings.set(field, await readSensor(field, id, token));
          } catch (error) {
            if (!(error instanceof HomeAssistantError)) throw error;
            failures.push(error.reason);
          }
        }),
      );
      if (dateInTimeZone(timezone) !== today) throw new HomeAssistantError("stale");

      const daily = { date: today };
      let total = 0;
      for (const field of dailyHaFields) {
        const reading = readings.get(field);
        if (!reading) continue;
        if (dateInTimeZone(timezone, new Date(reading.last_updated)) !== today) {
          failures.push("stale");
          continue;
        }
        const value = Number(reading.state);
        const metric = dailyHealthInput.safeParse({ date: today, [field]: value });
        if (!reading.state.trim() || !metric.success) {
          failures.push("sensor");
          continue;
        }
        Object.assign(daily, { [field]: value });
        total++;
      }
      if (total) await saveDailyHealthMetric(userId, daily, "home_assistant");

      const end = readings.get("sleep_end");
      const duration = readings.get("sleep_duration");
      if (end && duration) {
        const wake = new Date(end.state);
        const minutes = Number(duration.state);
        if (dateInTimeZone(timezone, wake) !== today) {
          failures.push("stale");
        } else if (
          Number.isInteger(minutes) &&
          (await saveSleep(userId, today, timezone, { duration_min: minutes }, "home_assistant"))
        ) {
          total += 2;
        } else {
          failures.push("sensor");
        }
      }
      if (!total) throw new HomeAssistantError(failures[0] ?? "sensor");
      await db
        .update(table)
        .set({ lastSyncAt: utcTimestamp(), lastError: total < inputs.length ? "partial" : null })
        .where(eq(table.userId, userId));
      return { date: today };
    } catch (error) {
      if (error instanceof HomeAssistantError) {
        await db.update(table).set({ lastError: error.reason }).where(eq(table.userId, userId));
      }
      throw error;
    }
  });
}

export async function syncAllHomeAssistant() {
  if (!env.HOME_ASSISTANT_URL) return;
  const rows = await db.select({ userId: table.userId }).from(table).where(ne(table.sensors, "{}"));
  for (const { userId } of rows) {
    try {
      await syncHomeAssistant(userId);
    } catch (error) {
      if (!(error instanceof HomeAssistantError)) console.error("Home Assistant sync failed");
    }
  }
}
