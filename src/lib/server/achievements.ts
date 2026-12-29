import { and, asc, desc, eq, gt, isNotNull, lte } from "drizzle-orm";
import { db, schema } from "@/db/index";
import { reconcileStrengthGoals } from "@/lib/server/fitness-goals";
import { readDiaryStreak } from "@/lib/server/food-diary/day-modes";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { listHabits } from "@/lib/server/wellbeing/activity";
import { getWaterDay } from "@/lib/server/wellbeing/hydration";
import { isUniqueViolation } from "@/lib/sql-errors";

const { exercises, goals, personalRecords, userAchievements, users } = schema;
const dailyMilestones = [7, 30, 100];
const weeklyMilestones = [1, 4, 12];
type Badge = {
  key: string;
  kind: "streak" | "record" | "goal";
  detail: Record<string, string | number>;
};

function streaks(key: string, best: number, marks: number[], detail: Badge["detail"]): Badge[] {
  return marks
    .filter((mark) => best >= mark)
    .map((mark) => ({
      key: `streak.${key}.${mark}`,
      kind: "streak",
      detail: { ...detail, count: mark },
    }));
}

export async function reconcileAchievements(userId: number) {
  const { today } = await getTargetContext(userId);
  await reconcileStrengthGoals(userId, today);
  const [food, water, habits, existing, records, reached] = await Promise.all([
    readDiaryStreak(userId, today),
    getWaterDay(userId, today, today),
    listHabits(userId, today, today, true),
    db
      .select({ key: userAchievements.key })
      .from(userAchievements)
      .where(eq(userAchievements.userId, userId)),
    db
      .select({
        exercise: exercises.nameEn,
        exerciseId: personalRecords.exerciseId,
        session: personalRecords.sessionId,
        metric: personalRecords.kind,
        value: personalRecords.value,
      })
      .from(personalRecords)
      .innerJoin(exercises, eq(exercises.id, personalRecords.exerciseId))
      .where(and(eq(personalRecords.userId, userId), lte(personalRecords.achievedOn, today))),
    db
      .select({ id: goals.id, title: goals.title, metric: goals.metric, value: goals.targetValue })
      .from(goals)
      .where(and(eq(goals.userId, userId), isNotNull(goals.achievedAt))),
  ]);
  const known = new Set(existing.map(({ key }) => key));
  const badges: Badge[] = [
    ...streaks("food", food.best, dailyMilestones, { metric: "food" }),
    ...streaks("water", water.streak.best, dailyMilestones, { metric: "water" }),
    ...habits.flatMap((habit) =>
      streaks(
        `habit.${habit.id}`,
        habit.streak.best,
        habit.target_type === "weekly" ? weeklyMilestones : dailyMilestones,
        { metric: habit.target_type === "weekly" ? "weeklyHabit" : "habit", name: habit.name },
      ),
    ),
    ...records.map(
      ({ exercise, exerciseId, session, metric, value }): Badge => ({
        key: `record.${session}.${exerciseId}.${metric}`,
        kind: "record",
        detail: { name: exercise, metric, value: Number(value) },
      }),
    ),
    ...reached.map(
      ({ id, title, metric, value }): Badge => ({
        key: `goal.${id}`,
        kind: "goal",
        detail: { name: title, metric, value: Number(value) },
      }),
    ),
  ];
  for (const badge of badges) {
    if (known.has(badge.key)) continue;
    try {
      await db
        .insert(userAchievements)
        .values({ ...badge, userId, detail: JSON.stringify(badge.detail) });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
}

export async function listAchievements(userId: number) {
  await reconcileAchievements(userId);
  const rows = await db
    .select()
    .from(userAchievements)
    .where(eq(userAchievements.userId, userId))
    .orderBy(desc(userAchievements.unlockedAt), desc(userAchievements.id));
  return {
    items: rows.map((row) => ({
      key: row.key,
      kind: row.kind,
      unlocked_at: row.unlockedAt,
      detail: JSON.parse(row.detail ?? "{}") as Badge["detail"],
    })),
    milestones: { daily: dailyMilestones, weekly: weeklyMilestones },
  };
}

export async function reconcileAllAchievements() {
  let after = 0;
  for (;;) {
    const batch = await db
      .select({ id: users.id })
      .from(users)
      .where(gt(users.id, after))
      .orderBy(asc(users.id))
      .limit(50);
    if (!batch.length) return;
    for (const { id } of batch) await reconcileAchievements(id);
    after = batch[batch.length - 1].id;
  }
}
