import { and, desc, eq, lte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { db, dialect, schema } from "@/db/index";
import { nutritionTargets as mysqlTargets } from "@/db/schema-mysql/nutrition";
import { dateInTimeZone, utcTimestamp } from "@/lib/dates";
import type { NutritionTarget, NutritionTargetHistory } from "@/lib/nutrition-targets";
import { getHealthProfile } from "@/lib/server/health-profile/store";

const { nutritionTargets, weightEntries } = schema;

export function readNutritionTarget(row: typeof nutritionTargets.$inferSelect): NutritionTarget {
  return {
    effective_from: row.effectiveFrom,
    kcal: Number(row.kcal),
    protein_g: Number(row.proteinG),
    carbs_g: Number(row.carbsG),
    fat_g: Number(row.fatG),
    fiber_g: row.fiberG === null ? null : Number(row.fiberG),
    source: row.source === "calculated" ? "calculated" : "manual",
  };
}

export async function getTargetContext(userId: number) {
  const profile = await getHealthProfile(userId);
  return { profile, today: dateInTimeZone(profile.timezone) };
}

export async function getLatestWeight(userId: number, today: string): Promise<number | null> {
  const [row] = await db
    .select({ weight: weightEntries.weightKg })
    .from(weightEntries)
    .where(and(eq(weightEntries.userId, userId), lte(weightEntries.measuredOn, today)))
    .orderBy(desc(weightEntries.measuredOn))
    .limit(1);
  const weight = Number(row?.weight);
  return weight >= 20 && weight <= 500 ? weight : null;
}

export async function getNutritionTarget(userId: number, day: string) {
  const [row] = await db
    .select()
    .from(nutritionTargets)
    .where(and(eq(nutritionTargets.userId, userId), lte(nutritionTargets.effectiveFrom, day)))
    .orderBy(desc(nutritionTargets.effectiveFrom))
    .limit(1);
  return row ? readNutritionTarget(row) : null;
}

export async function getNutritionTargetHistory(
  userId: number,
  today: string,
  day = today,
): Promise<NutritionTargetHistory> {
  const [current, rows, weight] = await Promise.all([
    getNutritionTarget(userId, day),
    db
      .select()
      .from(nutritionTargets)
      .where(eq(nutritionTargets.userId, userId))
      .orderBy(desc(nutritionTargets.effectiveFrom))
      .limit(30),
    getLatestWeight(userId, today),
  ]);
  return { today, current, history: rows.map(readNutritionTarget), latest_weight_kg: weight };
}

export async function saveNutritionTarget(
  userId: number,
  target: NutritionTarget,
  calcInputs: string | null,
) {
  const set = {
    kcal: target.kcal.toFixed(1),
    proteinG: target.protein_g.toFixed(1),
    carbsG: target.carbs_g.toFixed(1),
    fatG: target.fat_g.toFixed(1),
    fiberG: target.fiber_g?.toFixed(1) ?? null,
    source: target.source,
    calcInputs,
    updatedAt: utcTimestamp(),
  };
  const values = { ...set, userId, effectiveFrom: target.effective_from };
  if (dialect === "mysql") {
    const mysql = db as unknown as MySql2Database;
    await mysql.insert(mysqlTargets).values(values).onDuplicateKeyUpdate({ set });
  } else {
    await db
      .insert(nutritionTargets)
      .values(values)
      .onConflictDoUpdate({
        target: [nutritionTargets.userId, nutritionTargets.effectiveFrom],
        set,
      });
  }
  return target;
}
