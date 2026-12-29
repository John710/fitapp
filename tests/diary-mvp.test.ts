import assert from "node:assert/strict";
import { it } from "node:test";
import { diaryStreak } from "../src/lib/diary-streak.ts";
import {
  forecastWeight,
  type WeightGoal,
  weightProgress,
  weightSeries,
} from "../src/lib/weight.ts";
import { migrateTestDb } from "./helpers.ts";

it("bridges planned breaks without extending the diary streak", () => {
  const logged = new Set(["2026-03-01", "2026-03-03", "2026-03-04", "2026-03-08"]);
  const breaks = new Set(["2026-03-02", "2026-03-08"]);
  assert.deepEqual(diaryStreak("2026-03-05", logged, breaks), { current: 3, best: 3 });
  assert.deepEqual(diaryStreak("2026-03-08", logged, breaks), { current: 0, best: 3 });
});

it("uses calendar rather than sample windows for the measured trend and forecast", () => {
  const points = weightSeries(
    [
      ["2026-03-01", 85],
      ["2026-03-02", 84],
      ["2026-03-07", 83],
      ["2026-03-09", 82],
    ].map(([measured_on, weight_kg]) => ({
      measured_on: String(measured_on),
      weight_kg: Number(weight_kg),
      note: null,
    })),
  );
  assert.equal(points.at(-1)?.trend, 82.5);
  const goal: WeightGoal = {
    id: 1,
    title: "Test",
    target_value: 80,
    start_value: 85,
    start_date: "2026-03-01",
    target_date: null,
    status: "active",
    achieved_at: null,
  };
  assert.equal(weightProgress(goal, 82.5), 50);
  assert.ok(forecastWeight(points, "2026-03-09", goal));
  assert.equal(forecastWeight(points.slice(1), "2026-03-09", goal), null);
});

it("keeps recipe snapshots, verifies ownership, toggles diary modes, and updates weight goals", async () => {
  await migrateTestDb();
  const { db, schema } = await import("../src/db/index.ts");
  const { insertReturning } = await import("../src/db/helpers.ts");
  const { createProduct, removeProduct, updateProduct, listProducts } = await import(
    "../src/lib/server/food-catalog/products.ts"
  );
  const { lookupOffBarcode, normalizeOffProduct } = await import(
    "../src/lib/server/food-catalog/open-food-facts.ts"
  );
  const { saveRecipe, removeRecipe } = await import("../src/lib/server/food-catalog/recipes.ts");
  const { addCatalogEntry, getFoodDiaryDay, getFoodDiaryRange, removeFoodEntry } = await import(
    "../src/lib/server/food-diary/store.ts"
  );
  const { saveDiaryMode, saveMealMark } = await import("../src/lib/server/food-diary/day-modes.ts");
  const { createWeightGoal, getWeightOverview, saveWeight, updateWeightGoal } = await import(
    "../src/lib/server/weight/store.ts"
  );
  const owner = await insertReturning(
    schema.users,
    { name: "Owner", username: "owner", email: "owner@fitapp.invalid" },
    schema.users.id,
  );
  const other = await insertReturning(
    schema.users,
    { name: "Other", username: "other", email: "other@fitapp.invalid" },
    schema.users.id,
  );
  const barcode = "4006381333931";
  const off = {
    code: barcode,
    product_name_ru: "Пример",
    product_name: "Example",
    nutriments: { energy_100g: 418.4, proteins_100g: 5, fat_100g: 2 },
  };
  assert.equal(normalizeOffProduct(off, "ru")?.partial, true);
  await db.insert(schema.offProductsCache).values({
    barcode,
    found: true,
    payload: JSON.stringify(off),
    fetchedAt: "2020-01-01",
    expiresAt: "2099-12-31",
  });
  assert.equal((await lookupOffBarcode(barcode, "ru"))?.kcal, 100);
  const product = await createProduct(owner.id, {
    name: "Oats",
    unit_kind: "g",
    kcal: 400,
    protein_g: 10,
    carbs_g: 60,
    fat_g: 9,
    fiber_g: 8,
    is_favorite: true,
  });
  assert.equal((await listProducts(owner.id, "oats", "favorite"))[0]?.id, product.id);
  const input = {
    name: "Porridge",
    servings: 2,
    items: [{ product_id: product.id, quantity_g: 200 }],
  };
  await assert.rejects(saveRecipe(other.id, input));
  const recipe = await saveRecipe(owner.id, input);
  assert.ok(recipe);
  assert.equal(recipe.per_serving.kcal, 400);
  await assert.rejects(removeProduct(owner.id, product.id));
  const day = "2026-03-06";
  const recorded = await addCatalogEntry(owner.id, {
    source: "recipe",
    recipe_id: recipe.id,
    servings: 1.5,
    logged_on: day,
    meal_slot: "breakfast",
  });
  assert.equal(recorded?.entry.kcal, 600);
  assert.equal(
    await addCatalogEntry(other.id, {
      source: "recipe",
      recipe_id: recipe.id,
      servings: 1,
      logged_on: day,
      meal_slot: "lunch",
    }),
    null,
  );
  await updateProduct(owner.id, product.id, { kcal: 350 });
  const changed = await saveRecipe(owner.id, { ...input, servings: 4 }, recipe.id);
  assert.equal(changed?.per_serving.kcal, 175);
  assert.equal((await getFoodDiaryDay(owner.id, day)).totals.kcal, 600);
  await saveDiaryMode(owner.id, day, "soft");
  await saveMealMark(owner.id, day, "breakfast", true);
  assert.equal((await getFoodDiaryDay(owner.id, day)).totals.kcal, 0);
  assert.deepEqual((await getFoodDiaryDay(owner.id, day)).marks, ["breakfast"]);
  await saveDiaryMode(owner.id, day, "normal");
  assert.equal((await getFoodDiaryRange(owner.id, day, "2026-03-07")).days[0].totals.kcal, 600);
  await removeRecipe(owner.id, recipe.id);
  assert.equal((await getFoodDiaryDay(owner.id, day)).entries[0].recipe_id, null);
  assert.equal(await removeFoodEntry(owner.id, recorded?.entry.id ?? 0), true);

  await saveWeight(
    owner.id,
    { measured_on: "2026-03-01", weight_kg: 83.1, note: null },
    "2026-03-01",
  );
  const goal = await createWeightGoal(owner.id, "2026-03-01", {
    title: "Target",
    target_value: 82,
  });
  assert.ok(goal);
  assert.equal(
    await createWeightGoal(owner.id, "2026-03-01", { title: "Duplicate", target_value: 80 }),
    null,
  );
  await saveWeight(
    owner.id,
    { measured_on: "2026-03-09", weight_kg: 81.95, note: null },
    "2026-03-09",
  );
  const overview = await getWeightOverview(owner.id, "2026-03-09");
  assert.equal(overview.latest?.weight_kg, 81.95);
  assert.equal(overview.goal?.status, "achieved");
  await updateWeightGoal(owner.id, goal.id, "2026-03-09", { status: "archived" });
  assert.equal((await getWeightOverview(owner.id, "2026-03-09")).goal, null);
  assert.equal((await getWeightOverview(other.id, "2026-03-09")).latest, null);
});
