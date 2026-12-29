import { and, asc, desc, eq, gte, lte, ne } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { deleteReturning, insertReturning, updateReturning } from "@/db/helpers";
import { db, dialect, schema } from "@/db/index";
import * as mysql from "@/db/schema-mysql/body";
import { addDays, utcTimestamp } from "@/lib/dates";
import { withDbLock } from "@/lib/db-lock";
import {
  forecastWeight,
  reachedWeight,
  type WeightEntry,
  type WeightGoal,
  type WeightOverview,
  weightProgress,
  weightSeries,
} from "@/lib/weight";

const { goals, weightEntries } = schema;
const ownGoal = (userId: number) => and(eq(goals.userId, userId), eq(goals.type, "weight"));

function readGoal(row: typeof goals.$inferSelect): WeightGoal {
  return {
    id: row.id,
    title: row.title,
    target_value: Number(row.targetValue),
    start_value: row.startValue === null ? null : Number(row.startValue),
    start_date: row.startDate,
    target_date: row.targetDate,
    status: row.status as WeightGoal["status"],
    achieved_at: row.achievedAt,
  };
}

function readEntry(row: typeof weightEntries.$inferSelect): WeightEntry {
  return { measured_on: row.measuredOn, weight_kg: Number(row.weightKg), note: row.note };
}

async function measurements(userId: number, from: string, to: string) {
  const rows = await db
    .select()
    .from(weightEntries)
    .where(
      and(
        eq(weightEntries.userId, userId),
        gte(weightEntries.measuredOn, from),
        lte(weightEntries.measuredOn, to),
      ),
    )
    .orderBy(asc(weightEntries.measuredOn));
  return weightSeries(rows.map(readEntry));
}

async function currentGoal(userId: number) {
  const [row] = await db
    .select()
    .from(goals)
    .where(and(ownGoal(userId), ne(goals.status, "archived")))
    .orderBy(desc(goals.id))
    .limit(1);
  return row ? readGoal(row) : null;
}

export async function listWeightGoals(userId: number, includeArchived: boolean) {
  const rows = await db
    .select()
    .from(goals)
    .where(and(ownGoal(userId), includeArchived ? undefined : ne(goals.status, "archived")))
    .orderBy(desc(goals.id));
  return rows.map(readGoal);
}

export async function getWeightGoal(userId: number, id: number) {
  const [row] = await db
    .select()
    .from(goals)
    .where(and(ownGoal(userId), eq(goals.id, id)));
  return row ? readGoal(row) : null;
}

async function latestMeasurements(userId: number, today: string) {
  const [row] = await db
    .select({ day: weightEntries.measuredOn })
    .from(weightEntries)
    .where(and(eq(weightEntries.userId, userId), lte(weightEntries.measuredOn, today)))
    .orderBy(desc(weightEntries.measuredOn))
    .limit(1);
  if (!row) return [];
  let contextStart = addDays(today, -27);
  if (row.day < contextStart) contextStart = row.day;
  return measurements(userId, addDays(contextStart, -6), today);
}

export async function getWeightOverview(
  userId: number,
  today: string,
  from = addDays(today, -89),
  to = today,
): Promise<WeightOverview> {
  const [series, recent, goal] = await Promise.all([
    measurements(userId, addDays(from, -6), to),
    latestMeasurements(userId, today),
    currentGoal(userId),
  ]);
  const latest = recent.at(-1) ?? null;
  return {
    today,
    from,
    to,
    series: series.filter((point) => point.measured_on >= from),
    latest,
    goal,
    progress: weightProgress(goal, latest?.trend ?? null),
    forecast: forecastWeight(recent, today, goal),
  };
}

async function reconcileGoal(userId: number, today: string) {
  const goal = await currentGoal(userId);
  if (goal?.status !== "active") return;
  const entries = await latestMeasurements(userId, today);
  const latest = entries.at(-1);
  if (!latest || latest.measured_on < goal.start_date) return;
  const start =
    goal.start_value ??
    (await measurements(userId, goal.start_date, today))[0]?.trend ??
    latest.trend;
  const achieved = reachedWeight({ ...goal, start_value: start }, latest.trend);
  if (goal.start_value === null || achieved) {
    await db
      .update(goals)
      .set({
        startValue: start.toFixed(2),
        updatedAt: utcTimestamp(),
        ...(achieved ? { status: "achieved", achievedAt: utcTimestamp() } : {}),
      })
      .where(and(ownGoal(userId), eq(goals.id, goal.id), eq(goals.status, "active")));
  }
}

export async function saveWeight(
  userId: number,
  entry: Omit<WeightEntry, "note"> & { note?: WeightEntry["note"] },
  today: string,
): Promise<WeightEntry>;
export async function saveWeight(
  userId: number,
  entry: Omit<WeightEntry, "note"> & { note?: WeightEntry["note"] },
  today: string,
  source: "health",
): Promise<WeightEntry | null>;
export async function saveWeight(
  userId: number,
  entry: Omit<WeightEntry, "note"> & { note?: WeightEntry["note"] },
  today: string,
  source: "manual" | "health" = "manual",
) {
  return withDbLock(`weight:${userId}`, async () => {
    let note = entry.note ?? null;
    if (source === "health" || entry.note === undefined) {
      const [existing] = await db
        .select({ source: weightEntries.source, note: weightEntries.note })
        .from(weightEntries)
        .where(
          and(eq(weightEntries.userId, userId), eq(weightEntries.measuredOn, entry.measured_on)),
        );
      if (source === "health" && existing?.source === "manual") return null;
      if (entry.note === undefined) note = existing?.note ?? null;
    }
    const set = {
      source,
      weightKg: entry.weight_kg.toFixed(2),
      note,
      updatedAt: utcTimestamp(),
    };
    const values = { ...set, userId, measuredOn: entry.measured_on };
    if (dialect === "mysql") {
      await (db as unknown as MySql2Database)
        .insert(mysql.weightEntries)
        .values(values)
        .onDuplicateKeyUpdate({ set });
    } else {
      await db
        .insert(weightEntries)
        .values(values)
        .onConflictDoUpdate({ target: [weightEntries.userId, weightEntries.measuredOn], set });
    }
    await reconcileGoal(userId, today);
    return { ...entry, note };
  });
}

export async function removeWeight(userId: number, date: string, today: string) {
  return withDbLock(`weight:${userId}`, async () => {
    await db
      .delete(weightEntries)
      .where(and(eq(weightEntries.userId, userId), eq(weightEntries.measuredOn, date)));
    await reconcileGoal(userId, today);
  });
}

export async function createWeightGoal(
  userId: number,
  today: string,
  target: { title: string; target_value: number; target_date?: string | null },
) {
  return withDbLock(`weight:${userId}`, async () => {
    if (await currentGoal(userId)) return null;
    const baseline = (await latestMeasurements(userId, today)).at(-1)?.trend ?? null;
    const achieved = baseline !== null && Math.abs(baseline - target.target_value) < 0.005;
    return readGoal(
      await insertReturning(
        goals,
        {
          userId,
          type: "weight",
          metric: "kg",
          title: target.title,
          targetValue: target.target_value.toFixed(2),
          startValue: baseline?.toFixed(2) ?? null,
          startDate: today,
          targetDate: target.target_date ?? null,
          status: achieved ? "achieved" : "active",
          achievedAt: achieved ? utcTimestamp() : null,
        },
        goals.id,
      ),
    );
  });
}

export async function updateWeightGoal(
  userId: number,
  id: number,
  today: string,
  input: Partial<Pick<WeightGoal, "title" | "target_value" | "target_date" | "status">>,
) {
  return withDbLock(`weight:${userId}`, async () => {
    const existing = await getWeightGoal(userId, id);
    if (!existing) return null;
    await updateReturning(
      goals,
      goals.id,
      id,
      {
        title: input.title,
        targetValue: existing.status === "active" ? input.target_value?.toFixed(2) : undefined,
        targetDate: input.target_date,
        status: input.status,
        updatedAt: utcTimestamp(),
      },
      ownGoal(userId),
    );
    await reconcileGoal(userId, today);
    return getWeightGoal(userId, id);
  });
}

export async function removeWeightGoal(userId: number, id: number) {
  return withDbLock(`weight:${userId}`, async () =>
    Boolean(await deleteReturning(goals, goals.id, id, ownGoal(userId))),
  );
}
