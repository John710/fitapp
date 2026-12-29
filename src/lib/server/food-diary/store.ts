import { and, asc, eq, gte, like, lte } from "drizzle-orm";
import { deleteReturning, insertReturning, updateReturning } from "@/db/helpers";
import { db, schema } from "@/db/index";
import { rows, transaction, write } from "@/db/transactions";
import { addDays, diffDays, utcTimestamp } from "@/lib/dates";
import { withDbLock } from "@/lib/db-lock";
import {
  type FoodDiaryDay,
  type FoodEntry,
  firstDiaryDate,
  type MealSlot,
  maxEntryNutrient,
  sumFoodEntries,
} from "@/lib/food-diary";
import { getProduct } from "@/lib/server/food-catalog/products";
import { getRecipe } from "@/lib/server/food-catalog/recipes";
import {
  getNutritionTarget,
  getTargetContext,
  readNutritionTarget,
} from "@/lib/server/nutrition-targets/store";
import { isUniqueViolation } from "@/lib/sql-errors";
import { readDiaryMode, readDiaryStreak } from "./day-modes";
import type { EntryInput } from "./schemas";

const { foodEntries } = schema;

function readEntry(row: typeof foodEntries.$inferSelect): FoodEntry {
  return {
    id: row.id,
    logged_on: row.loggedOn,
    meal_slot: row.mealSlot as FoodEntry["meal_slot"],
    name: row.name,
    quantity_g: row.quantityG === null ? null : Number(row.quantityG),
    servings: row.servings === null ? null : Number(row.servings),
    fiber_g: row.fiberG === null ? null : Number(row.fiberG),
    product_id: row.productId,
    recipe_id: row.recipeId,
    kcal: Number(row.kcal),
    protein_g: Number(row.proteinG),
    carbs_g: Number(row.carbsG),
    fat_g: Number(row.fatG),
    source: row.source,
  };
}

export async function repeatMeal(userId: number, date: string, slot: MealSlot, requestId: string) {
  if (date === firstDiaryDate) return "empty";
  // Group all snapshots under one retry key while leaving room for the original row ID.
  const prefix = `r${requestId.toLowerCase().replaceAll("-", "").slice(0, 24)}`;
  return withDbLock(`repeat-meal:${userId}:${date}`, () =>
    transaction(function* () {
      const alreadyCopied = (yield rows((tx) =>
        tx
          .select({ id: foodEntries.id })
          .from(foodEntries)
          .where(
            and(eq(foodEntries.userId, userId), like(foodEntries.clientRequestId, `${prefix}%`)),
          )
          .limit(1),
      )) as Array<{ id: number }>;
      if (alreadyCopied.length) return "copied";
      const { dayFlags } = schema;
      const flags = (yield rows((tx) =>
        tx
          .select()
          .from(dayFlags)
          .where(and(eq(dayFlags.userId, userId), eq(dayFlags.day, date))),
      )) as Array<typeof dayFlags.$inferSelect>;
      if (flags[0]?.isSoft || flags[0]?.isPlannedBreak) return "unavailable";
      const source = (yield rows((tx) =>
        tx
          .select()
          .from(foodEntries)
          .where(
            and(
              eq(foodEntries.userId, userId),
              eq(foodEntries.loggedOn, addDays(date, -1)),
              eq(foodEntries.mealSlot, slot),
            ),
          )
          .orderBy(asc(foodEntries.id)),
      )) as Array<typeof foodEntries.$inferSelect>;
      if (!source.length) return "empty";

      const copies = source.map(
        ({ id, createdAt: _createdAt, updatedAt: _updatedAt, ...entry }) => ({
          ...entry,
          loggedOn: date,
          clientRequestId: prefix + id.toString(36),
        }),
      );
      for (let offset = 0; offset < copies.length; offset += 40) {
        yield write((tx) => tx.insert(foodEntries).values(copies.slice(offset, offset + 40)));
      }
      return "copied";
    }),
  );
}

export async function getFoodDiaryDay(
  userId: number,
  date?: string,
  localToday?: string,
): Promise<FoodDiaryDay> {
  const today = localToday ?? (await getTargetContext(userId)).today;
  const loggedOn = date ?? today;
  const [rows, target, settings, streak] = await Promise.all([
    db
      .select()
      .from(foodEntries)
      .where(and(eq(foodEntries.userId, userId), eq(foodEntries.loggedOn, loggedOn)))
      .orderBy(asc(foodEntries.id)),
    getNutritionTarget(userId, loggedOn),
    readDiaryMode(userId, loggedOn),
    readDiaryStreak(userId, today),
  ]);
  return summarizeDay(today, loggedOn, rows.map(readEntry), target, settings, streak);
}

function summarizeDay(
  today: string,
  date: string,
  entries: FoodEntry[],
  target: FoodDiaryDay["target"],
  settings: Pick<FoodDiaryDay, "mode" | "marks">,
  streak: FoodDiaryDay["streak"],
): FoodDiaryDay {
  const normal = settings.mode === "normal";
  const fiberValues = entries.flatMap((entry) => (entry.fiber_g === null ? [] : [entry.fiber_g]));
  return {
    today,
    date,
    entries,
    target: normal ? target : null,
    totals: sumFoodEntries(normal ? entries : []),
    ...settings,
    streak,
    fiber_g:
      normal && fiberValues.length
        ? fiberValues.reduce((sum, amount) => sum + Math.round(amount * 100), 0) / 100
        : null,
  };
}

export async function getFoodDiaryRange(userId: number, from: string, to: string) {
  const { today } = await getTargetContext(userId);
  const { dayFlags, mealMarks, nutritionTargets } = schema;
  const [rows, flags, marks, targets, initial, streak] = await Promise.all([
    db
      .select()
      .from(foodEntries)
      .where(
        and(
          eq(foodEntries.userId, userId),
          gte(foodEntries.loggedOn, from),
          lte(foodEntries.loggedOn, to),
        ),
      )
      .orderBy(asc(foodEntries.id)),
    db
      .select()
      .from(dayFlags)
      .where(and(eq(dayFlags.userId, userId), gte(dayFlags.day, from), lte(dayFlags.day, to))),
    db
      .select()
      .from(mealMarks)
      .where(and(eq(mealMarks.userId, userId), gte(mealMarks.day, from), lte(mealMarks.day, to))),
    db
      .select()
      .from(nutritionTargets)
      .where(
        and(
          eq(nutritionTargets.userId, userId),
          gte(nutritionTargets.effectiveFrom, from),
          lte(nutritionTargets.effectiveFrom, to),
        ),
      )
      .orderBy(asc(nutritionTargets.effectiveFrom)),
    getNutritionTarget(userId, from),
    readDiaryStreak(userId, today),
  ]);
  const flagsByDay = new Map(flags.map((row) => [row.day, row]));
  const marksByDay = Map.groupBy(marks, (row) => row.day);
  const entries = Map.groupBy(rows, (row) => row.loggedOn);
  let target = initial;
  let index = 0;
  const days = Array.from({ length: diffDays(from, to) + 1 }, (_, offset) => {
    const date = addDays(from, offset);
    const change = targets[index];
    if (change?.effectiveFrom === date) {
      target = readNutritionTarget(change);
      index++;
    }
    const flag = flagsByDay.get(date);
    const mode = flag?.isPlannedBreak ? "break" : flag?.isSoft ? "soft" : "normal";
    return summarizeDay(
      today,
      date,
      (entries.get(date) ?? []).map(readEntry),
      target,
      {
        mode,
        marks: (marksByDay.get(date) ?? []).map((mark) => mark.mealSlot as FoodEntry["meal_slot"]),
      },
      streak,
    );
  });
  return { from, to, today, days };
}

export async function addQuickEntry(
  userId: number,
  input: EntryInput,
  requestId?: string,
  source: "quick" | "ai" = "quick",
) {
  return insertSnapshot({
    userId,
    loggedOn: input.logged_on,
    mealSlot: input.meal_slot,
    name: input.name,
    quantityG: input.quantity_g?.toFixed(2) ?? null,
    servings: input.quantity_g === null ? "1.00" : null,
    kcal: input.kcal.toFixed(2),
    proteinG: input.protein_g.toFixed(2),
    carbsG: input.carbs_g.toFixed(2),
    fatG: input.fat_g.toFixed(2),
    source,
    clientRequestId: requestId,
  });
}

async function insertSnapshot(values: typeof foodEntries.$inferInsert) {
  try {
    const row = await insertReturning(foodEntries, values, foodEntries.id);
    return { entry: readEntry(row), created: true };
  } catch (error) {
    if (!values.clientRequestId || !isUniqueViolation(error)) throw error;
    const [existing] = await db
      .select()
      .from(foodEntries)
      .where(
        and(
          eq(foodEntries.userId, values.userId),
          eq(foodEntries.clientRequestId, values.clientRequestId),
        ),
      )
      .limit(1);
    if (!existing) throw error;
    return { entry: readEntry(existing), created: false };
  }
}

type CatalogPortion =
  | { source: "product"; product_id: number; quantity_g: number }
  | { source: "recipe"; recipe_id: number; servings: number };

async function catalogSnapshot(userId: number, input: CatalogPortion) {
  const product = input.source === "product" ? await getProduct(userId, input.product_id) : null;
  const recipe = input.source === "recipe" ? await getRecipe(userId, input.recipe_id) : null;
  const base = product ?? recipe?.per_serving;
  if (!base) return null;
  const factor = input.source === "product" ? input.quantity_g / 100 : input.servings;
  const amounts = [base.kcal, base.protein_g, base.carbs_g, base.fat_g, base.fiber_g ?? 0].map(
    (value) => factor * value,
  );
  if (amounts.some((amount) => amount > maxEntryNutrient)) return null;
  return {
    name: product?.name ?? recipe?.name ?? "",
    productId: product?.id ?? null,
    recipeId: recipe?.id ?? null,
    quantityG: input.source === "product" ? input.quantity_g.toFixed(2) : null,
    servings: input.source === "recipe" ? input.servings.toFixed(2) : null,
    kcal: amounts[0].toFixed(2),
    proteinG: amounts[1].toFixed(2),
    carbsG: amounts[2].toFixed(2),
    fatG: amounts[3].toFixed(2),
    fiberG: base.fiber_g == null ? null : amounts[4].toFixed(2),
  };
}

export async function addCatalogEntry(
  userId: number,
  input: CatalogPortion & Pick<EntryInput, "logged_on" | "meal_slot">,
  requestId?: string,
) {
  const values = await catalogSnapshot(userId, input);
  if (!values) return null;
  return insertSnapshot({
    ...values,
    userId,
    loggedOn: input.logged_on,
    mealSlot: input.meal_slot,
    source: input.source,
    clientRequestId: requestId,
  });
}

export async function updateCatalogEntry(
  userId: number,
  id: number,
  input:
    | Omit<Extract<CatalogPortion, { source: "product" }>, "product_id">
    | Omit<Extract<CatalogPortion, { source: "recipe" }>, "recipe_id">,
  mealSlot?: FoodEntry["meal_slot"],
  date?: string,
) {
  const own = and(eq(foodEntries.userId, userId), eq(foodEntries.source, input.source));
  const [old] = await db
    .select()
    .from(foodEntries)
    .where(and(eq(foodEntries.id, id), own));
  if (!old) return null;
  const portion =
    input.source === "product" && old.productId !== null
      ? { ...input, product_id: old.productId }
      : input.source === "recipe" && old.recipeId !== null
        ? { ...input, recipe_id: old.recipeId }
        : null;
  const values = portion && (await catalogSnapshot(userId, portion));
  if (!values) return null;
  const row = await updateReturning(
    foodEntries,
    foodEntries.id,
    id,
    {
      ...values,
      mealSlot,
      loggedOn: date,
      updatedAt: utcTimestamp(),
    },
    own,
  );
  return row ? readEntry(row) : null;
}

function ownedQuickEntry(userId: number) {
  return and(eq(foodEntries.userId, userId), eq(foodEntries.source, "quick"));
}

export async function updateQuickEntry(userId: number, id: number, input: Partial<EntryInput>) {
  const condition = ownedQuickEntry(userId);
  const row = await updateReturning(
    foodEntries,
    foodEntries.id,
    id,
    {
      loggedOn: input.logged_on,
      mealSlot: input.meal_slot,
      name: input.name,
      ...(input.quantity_g !== undefined && {
        quantityG: input.quantity_g?.toFixed(2) ?? null,
        servings: input.quantity_g === null ? "1.00" : null,
      }),
      kcal: input.kcal?.toFixed(2),
      proteinG: input.protein_g?.toFixed(2),
      carbsG: input.carbs_g?.toFixed(2),
      fatG: input.fat_g?.toFixed(2),
      updatedAt: utcTimestamp(),
    },
    condition,
  );
  if (row) return readEntry(row);
  // A no-op update can report zero changed rows. Resolve it with the same ownership predicate.
  const [unchanged] = await db
    .select()
    .from(foodEntries)
    .where(and(eq(foodEntries.id, id), condition));
  return unchanged ? readEntry(unchanged) : undefined;
}

export async function removeFoodEntry(userId: number, id: number) {
  return Boolean(
    await deleteReturning(foodEntries, foodEntries.id, id, eq(foodEntries.userId, userId)),
  );
}
