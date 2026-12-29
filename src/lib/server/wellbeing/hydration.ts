import { and, asc, desc, eq, lte, sum } from "drizzle-orm";
import { deleteReturning, insertReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { upsert } from "@/db/upsert";
import { diaryStreak } from "@/lib/diary-streak";
import { isUniqueViolation } from "@/lib/sql-errors";

const { waterEntries: entries, waterTargets: targets, dayFlags } = schema;

export async function getWaterDay(userId: number, date: string, today: string) {
  const [rows, limits, totals, breaks] = await Promise.all([
    db
      .select()
      .from(entries)
      .where(and(eq(entries.userId, userId), eq(entries.loggedOn, date)))
      .orderBy(desc(entries.id)),
    db.select().from(targets).where(eq(targets.userId, userId)).orderBy(asc(targets.effectiveFrom)),
    db
      .select({ day: entries.loggedOn, amount: sum(entries.amountMl) })
      .from(entries)
      .where(and(eq(entries.userId, userId), lte(entries.loggedOn, today)))
      .groupBy(entries.loggedOn)
      .orderBy(asc(entries.loggedOn)),
    db
      .select({ day: dayFlags.day })
      .from(dayFlags)
      .where(and(eq(dayFlags.userId, userId), eq(dayFlags.isPlannedBreak, true))),
  ]);
  const limit = limits.findLast((target) => target.effectiveFrom <= date);
  const qualified = new Set<string>();
  let index = 0;
  for (const total of totals) {
    while (limits[index]?.effectiveFrom <= total.day) index++;
    const active = limits[index - 1];
    if (active && Number(total.amount) >= active.amountMl) qualified.add(total.day);
  }
  return {
    date,
    today,
    total_ml: rows.reduce((total, row) => total + row.amountMl, 0),
    target_ml: limit?.amountMl ?? null,
    entries: rows.map((row) => ({ id: row.id, logged_on: row.loggedOn, amount_ml: row.amountMl })),
    streak: diaryStreak(today, qualified, new Set(breaks.map(({ day }) => day))),
  };
}

export async function addWater(
  userId: number,
  loggedOn: string,
  amountMl: number,
  requestId?: string,
  source = "web",
) {
  try {
    return await insertReturning(
      entries,
      { userId, loggedOn, amountMl, requestId, source },
      entries.id,
    );
  } catch (error) {
    if (!requestId || !isUniqueViolation(error)) throw error;
    const [existing] = await db
      .select()
      .from(entries)
      .where(and(eq(entries.userId, userId), eq(entries.requestId, requestId)));
    if (!existing) throw error;
    return existing;
  }
}

export async function removeWater(userId: number, id: number) {
  return Boolean(await deleteReturning(entries, entries.id, id, eq(entries.userId, userId)));
}

export async function saveWaterTarget(userId: number, effectiveFrom: string, amountMl: number) {
  await upsert(
    targets,
    { userId, effectiveFrom, amountMl },
    [targets.userId, targets.effectiveFrom],
    { amountMl },
  );
}
