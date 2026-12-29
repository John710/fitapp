import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { deleteReturning, insertReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { upsert } from "@/db/upsert";
import { activityKinds, decodeRoute } from "@/lib/activity";
import { utcTimestamp } from "@/lib/dates";
import { diaryDate } from "@/lib/server/food-diary/schemas";

const { activityEntries, dailyMetrics } = schema;
const fields = z.strictObject({
  performed_on: diaryDate,
  kind: z.enum(activityKinds),
  started_at: z.iso.datetime({ offset: true }).nullable().optional(),
  duration_min: z.int().min(1).max(1440),
  distance_km: z.number().min(0).max(9999.99).multipleOf(0.01).nullable().optional(),
  avg_hr: z.int().min(30).max(250).nullable().optional(),
  calories: z.int().min(0).max(20000).nullable().optional(),
  note: z.string().trim().max(4000).nullable().optional(),
  route_polyline: z
    .string()
    .min(1)
    .max(20_000)
    .refine((value) => decodeRoute(value).length > 1)
    .nullable()
    .optional(),
});
export const activityInput = fields;
export const activityEdit = fields.partial().refine((value) => Object.keys(value).length > 0);
export const importedActivityInput = fields.extend({
  external_id: z.string().trim().min(1).max(120),
});
type ActivityInput = z.infer<typeof activityInput>;
type ImportedInput = z.infer<typeof importedActivityInput>;

function payload(row: typeof activityEntries.$inferSelect) {
  return {
    id: row.id,
    kind: row.kind,
    performed_on: row.performedOn,
    duration_min: row.durationMin,
    started_at: row.startedAt,
    distance_km: row.distanceKm === null ? null : Number(row.distanceKm),
    avg_hr: row.avgHr,
    calories: row.calories,
    note: row.note,
    route_polyline: row.routePolyline,
    source: row.source,
  };
}

function fieldsToRow(input: Partial<ActivityInput>) {
  return {
    performedOn: input.performed_on,
    kind: input.kind,
    durationMin: input.duration_min,
    startedAt: input.started_at ? utcTimestamp(new Date(input.started_at)) : input.started_at,
    distanceKm:
      typeof input.distance_km === "number" ? input.distance_km.toFixed(2) : input.distance_km,
    avgHr: input.avg_hr,
    calories: input.calories,
    note: input.note,
    routePolyline: input.route_polyline,
    updatedAt: utcTimestamp(),
  };
}

export async function listActivity(userId: number, from: string, to: string) {
  const rows = await db
    .select()
    .from(activityEntries)
    .where(
      and(
        eq(activityEntries.userId, userId),
        gte(activityEntries.performedOn, from),
        lte(activityEntries.performedOn, to),
      ),
    )
    .orderBy(desc(activityEntries.performedOn), desc(activityEntries.id));
  return rows.map(payload);
}

export async function createActivity(userId: number, input: ActivityInput) {
  const values = fieldsToRow(input);
  return payload(
    await insertReturning(
      activityEntries,
      {
        ...values,
        userId,
        performedOn: input.performed_on,
        kind: input.kind,
        durationMin: input.duration_min,
      },
      activityEntries.id,
    ),
  );
}

export async function editActivity(
  userId: number,
  id: number,
  input: z.infer<typeof activityEdit>,
) {
  const row = await updateReturning(
    activityEntries,
    activityEntries.id,
    id,
    fieldsToRow(input),
    eq(activityEntries.userId, userId),
  );
  return row ? payload(row) : null;
}

export async function removeActivity(userId: number, id: number) {
  return Boolean(
    await deleteReturning(
      activityEntries,
      activityEntries.id,
      id,
      eq(activityEntries.userId, userId),
    ),
  );
}

export async function importActivity(
  userId: number,
  source: string,
  input: ImportedInput,
  preserveExisting = false,
) {
  const set = fieldsToRow(input);
  await upsert(
    activityEntries,
    {
      ...set,
      userId,
      externalId: input.external_id,
      source,
      performedOn: input.performed_on,
      kind: input.kind,
      durationMin: input.duration_min,
    },
    [activityEntries.userId, activityEntries.source, activityEntries.externalId],
    preserveExisting ? { durationMin: sql`${activityEntries.durationMin}` } : set,
  );
}

export async function saveManualSteps(userId: number, day: string, steps: number) {
  const set = { steps, stepsSource: "manual", updatedAt: utcTimestamp() };
  await upsert(dailyMetrics, { userId, day, ...set }, [dailyMetrics.userId, dailyMetrics.day], set);
}

export async function getActivitySummary(userId: number, from: string, to: string) {
  const [activity, days] = await Promise.all([
    listActivity(userId, from, to),
    db
      .select({ date: dailyMetrics.day, steps: dailyMetrics.steps })
      .from(dailyMetrics)
      .where(
        and(
          eq(dailyMetrics.userId, userId),
          gte(dailyMetrics.day, from),
          lte(dailyMetrics.day, to),
        ),
      )
      .orderBy(asc(dailyMetrics.day)),
  ]);
  return {
    from,
    to,
    activity,
    days,
    duration_min: activity.reduce((sum, entry) => sum + entry.duration_min, 0),
  };
}
