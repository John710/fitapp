import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { deleteReturning, insertReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { upsert } from "@/db/upsert";
import { addDays, diffDays, parseDateOnly, utcTimestamp } from "@/lib/dates";
import { diaryStreak } from "@/lib/diary-streak";

const { habits, habitLogs, supplements, supplementLogs, dayFlags } = schema;

function monday(date: string) {
  return addDays(date, -((parseDateOnly(date).getUTCDay() + 6) % 7));
}

export function weeklyHabitStreak(today: string, marked: readonly string[], goal: number) {
  const weeks = new Map<string, number>();
  for (const day of new Set(marked)) {
    if (day > today) continue;
    const key = monday(day);
    weeks.set(key, (weeks.get(key) ?? 0) + 1);
  }
  const qualified = new Set([...weeks].filter(([, count]) => count >= goal).map(([week]) => week));
  const currentWeek = monday(today);
  let cursor = qualified.has(currentWeek) ? currentWeek : addDays(currentWeek, -7);
  let current = 0;
  while (qualified.has(cursor)) {
    current++;
    cursor = addDays(cursor, -7);
  }
  let previous: string | null = null;
  let run = 0;
  let best = 0;
  for (const week of [...qualified].sort()) {
    if (previous === null || diffDays(previous, week) !== 7) run = 0;
    best = Math.max(best, ++run);
    previous = week;
  }
  return { current, best, week_total: weeks.get(currentWeek) ?? 0 };
}

export async function listHabits(userId: number, date: string, today: string, archived = false) {
  const rows = await db
    .select()
    .from(habits)
    .where(and(eq(habits.userId, userId), archived ? undefined : eq(habits.isArchived, false)))
    .orderBy(asc(habits.position), asc(habits.id));
  if (!rows.length) return [];
  const [marks, flags] = await Promise.all([
    db
      .select()
      .from(habitLogs)
      .where(
        and(
          inArray(
            habitLogs.habitId,
            rows.map(({ id }) => id),
          ),
          lte(habitLogs.loggedOn, today > date ? today : date),
        ),
      ),
    db
      .select({ day: dayFlags.day })
      .from(dayFlags)
      .where(and(eq(dayFlags.userId, userId), eq(dayFlags.isPlannedBreak, true))),
  ]);
  const byHabit = Map.groupBy(marks, (mark) => mark.habitId);
  const breaks = new Set(flags.map(({ day }) => day));
  return rows.map((row) => {
    const days = (byHabit.get(row.id) ?? []).map(({ loggedOn }) => loggedOn);
    const streak =
      row.targetType === "weekly"
        ? weeklyHabitStreak(today, days, row.weeklyTarget ?? 1)
        : diaryStreak(today, new Set(days), breaks);
    return {
      id: row.id,
      name: row.name,
      icon: row.icon,
      target_type: row.targetType,
      weekly_target: row.weeklyTarget,
      is_archived: row.isArchived,
      marked: days.includes(date),
      streak,
    };
  });
}

export async function saveHabit(
  userId: number,
  input: {
    name: string;
    icon?: string | null;
    target_type: "daily" | "weekly";
    weekly_target?: number | null;
  },
  id?: number,
) {
  const values = {
    name: input.name,
    icon: input.icon ?? null,
    targetType: input.target_type,
    weeklyTarget: input.weekly_target ?? null,
    updatedAt: utcTimestamp(),
  };
  return id === undefined
    ? insertReturning(habits, { ...values, userId }, habits.id)
    : updateReturning(habits, habits.id, id, values, eq(habits.userId, userId));
}

export async function archiveHabit(userId: number, id: number, archived: boolean) {
  return updateReturning(
    habits,
    habits.id,
    id,
    { isArchived: archived, updatedAt: utcTimestamp() },
    eq(habits.userId, userId),
  );
}

export async function listSupplements(userId: number, date: string, inactive = false) {
  const rows = await db
    .select()
    .from(supplements)
    .where(
      and(eq(supplements.userId, userId), inactive ? undefined : eq(supplements.isActive, true)),
    )
    .orderBy(asc(supplements.position), asc(supplements.id));
  const marked = new Set(
    rows.length
      ? (
          await db
            .select({ id: supplementLogs.supplementId })
            .from(supplementLogs)
            .where(
              and(
                inArray(
                  supplementLogs.supplementId,
                  rows.map(({ id }) => id),
                ),
                eq(supplementLogs.loggedOn, date),
              ),
            )
        ).map(({ id }) => id)
      : [],
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    dosage: row.dosage,
    schedule_note: row.scheduleNote,
    is_active: row.isActive,
    marked: marked.has(row.id),
  }));
}

export async function saveSupplement(
  userId: number,
  input: {
    name?: string;
    dosage?: string | null;
    schedule_note?: string | null;
    is_active?: boolean;
  },
  id?: number,
) {
  const values = {
    name: input.name,
    dosage: input.dosage,
    scheduleNote: input.schedule_note,
    isActive: input.is_active,
    updatedAt: utcTimestamp(),
  };
  if (id !== undefined)
    return updateReturning(supplements, supplements.id, id, values, eq(supplements.userId, userId));
  if (!input.name) return undefined;
  return insertReturning(supplements, { ...values, userId, name: input.name }, supplements.id);
}

export async function removeSupplement(userId: number, id: number) {
  const [history] = await db
    .select({ id: supplementLogs.supplementId })
    .from(supplementLogs)
    .innerJoin(supplements, eq(supplements.id, supplementLogs.supplementId))
    .where(and(eq(supplements.userId, userId), eq(supplementLogs.supplementId, id)))
    .limit(1);
  if (history) return Boolean(await saveSupplement(userId, { is_active: false }, id));
  return Boolean(
    await deleteReturning(supplements, supplements.id, id, eq(supplements.userId, userId)),
  );
}

export async function setHabitMark(userId: number, id: number, loggedOn: string, marked: boolean) {
  const [owner] = await db
    .select({ id: habits.id })
    .from(habits)
    .where(and(eq(habits.id, id), eq(habits.userId, userId)));
  if (!owner) return false;
  if (marked)
    await upsert(habitLogs, { habitId: id, loggedOn }, [habitLogs.habitId, habitLogs.loggedOn], {
      loggedOn,
    });
  else
    await db
      .delete(habitLogs)
      .where(and(eq(habitLogs.habitId, id), eq(habitLogs.loggedOn, loggedOn)));
  return true;
}

export async function setSupplementMark(
  userId: number,
  id: number,
  loggedOn: string,
  marked: boolean,
) {
  const [owner] = await db
    .select({ id: supplements.id })
    .from(supplements)
    .where(and(eq(supplements.id, id), eq(supplements.userId, userId)));
  if (!owner) return false;
  if (marked)
    await upsert(
      supplementLogs,
      { supplementId: id, loggedOn },
      [supplementLogs.supplementId, supplementLogs.loggedOn],
      { loggedOn },
    );
  else
    await db
      .delete(supplementLogs)
      .where(and(eq(supplementLogs.supplementId, id), eq(supplementLogs.loggedOn, loggedOn)));
  return true;
}
