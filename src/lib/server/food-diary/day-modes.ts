import { and, eq, lte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { db, dialect, schema } from "@/db/index";
import * as mysql from "@/db/schema-mysql/nutrition";
import { utcTimestamp } from "@/lib/dates";
import { diaryStreak } from "@/lib/diary-streak";
import type { FoodDiaryDay, MealSlot } from "@/lib/food-diary";

const { dayFlags, mealMarks, foodEntries } = schema;
const flagAt = (userId: number, date: string) =>
  and(eq(dayFlags.userId, userId), eq(dayFlags.day, date));

export async function readDiaryMode(
  userId: number,
  date: string,
): Promise<Pick<FoodDiaryDay, "mode" | "marks">> {
  const [[flags], marks] = await Promise.all([
    db.select().from(dayFlags).where(flagAt(userId, date)),
    db
      .select({ slot: mealMarks.mealSlot })
      .from(mealMarks)
      .where(and(eq(mealMarks.userId, userId), eq(mealMarks.day, date))),
  ]);
  return {
    mode: flags?.isPlannedBreak ? "break" : flags?.isSoft ? "soft" : "normal",
    marks: marks.map(({ slot }) => slot as MealSlot),
  };
}

export async function readDiaryStreak(userId: number, today: string) {
  const [flags, entries, marks] = await Promise.all([
    db
      .select()
      .from(dayFlags)
      .where(and(eq(dayFlags.userId, userId), lte(dayFlags.day, today))),
    db
      .selectDistinct({ day: foodEntries.loggedOn })
      .from(foodEntries)
      .where(and(eq(foodEntries.userId, userId), lte(foodEntries.loggedOn, today))),
    db
      .selectDistinct({ day: mealMarks.day })
      .from(mealMarks)
      .where(and(eq(mealMarks.userId, userId), lte(mealMarks.day, today))),
  ]);
  const soft = new Set(flags.filter((flag) => flag.isSoft).map(({ day }) => day));
  const breaks = new Set(flags.filter((flag) => flag.isPlannedBreak).map(({ day }) => day));
  const logged = new Set([
    ...entries.map(({ day }) => day).filter((day) => !soft.has(day)),
    ...marks.map(({ day }) => day).filter((day) => soft.has(day)),
  ]);
  return diaryStreak(today, logged, breaks);
}

export async function saveDiaryMode(
  userId: number,
  day: string,
  mode: FoodDiaryDay["mode"],
  label: string | null = null,
) {
  if (mode === "normal") {
    await db.delete(dayFlags).where(flagAt(userId, day));
    return;
  }
  const set = {
    isSoft: mode === "soft",
    isPlannedBreak: mode === "break",
    label,
    updatedAt: utcTimestamp(),
  };
  const values = { userId, day, ...set };
  if (dialect === "mysql") {
    await (db as unknown as MySql2Database)
      .insert(mysql.dayFlags)
      .values(values)
      .onDuplicateKeyUpdate({ set });
  } else {
    await db
      .insert(dayFlags)
      .values(values)
      .onConflictDoUpdate({ target: [dayFlags.userId, dayFlags.day], set });
  }
}

export async function saveMealMark(
  userId: number,
  day: string,
  mealSlot: MealSlot,
  checked: boolean,
) {
  const values = { userId, day, mealSlot };
  if (!checked) {
    await db
      .delete(mealMarks)
      .where(
        and(eq(mealMarks.userId, userId), eq(mealMarks.day, day), eq(mealMarks.mealSlot, mealSlot)),
      );
  } else if (dialect === "mysql") {
    await (db as unknown as MySql2Database)
      .insert(mysql.mealMarks)
      .values(values)
      .onDuplicateKeyUpdate({ set: { mealSlot } });
  } else {
    await db.insert(mealMarks).values(values).onConflictDoNothing();
  }
}
