import assert from "node:assert/strict";
import { it } from "node:test";
import { migrateTestDb } from "./helpers.ts";

it("reports evaluated days and exports only the owner's records with safe CSV cells", async () => {
  await migrateTestDb();
  const { schema } = await import("../src/db/index.ts");
  const { insertReturning } = await import("../src/db/helpers.ts");
  const { compareReports } = await import("../src/lib/server/reports.ts");
  const { exportToCsv, exportUserDiary } = await import("../src/lib/server/diary-export.ts");
  const { addQuickEntry } = await import("../src/lib/server/food-diary/store.ts");
  const { saveWaterTarget, addWater } = await import("../src/lib/server/wellbeing/hydration.ts");
  const { db } = await import("../src/db/index.ts");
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
  const meal = {
    meal_slot: "breakfast",
    name: "=1+2",
    quantity_g: null,
    kcal: 400,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
  } as const;
  await addQuickEntry(owner.id, { ...meal, logged_on: "2026-03-08" });
  await addQuickEntry(owner.id, { ...meal, logged_on: "2026-03-09", kcal: 600 });
  await addQuickEntry(other.id, { ...meal, logged_on: "2026-03-08", name: "Other person's food" });
  await db.insert(schema.dayFlags).values({ userId: owner.id, day: "2026-03-09", isSoft: true });
  await saveWaterTarget(owner.id, "2026-03-07", 1000);
  await addWater(owner.id, "2026-03-08", 1250);
  const { current, previous, change } = await compareReports(owner.id, "2026-03-08", "2026-03-09");
  assert.equal(current.summary.evaluated_days, 1);
  assert.equal(current.summary.nutrition_total.kcal, 400);
  assert.equal(current.summary.water_target_days, 1);
  assert.equal(previous.summary.nutrition_average.kcal, null);
  assert.equal(change.calories.percent, null);
  const exported = await exportUserDiary(owner.id);
  assert.equal(exported.food_entries.rows.length, 2);
  assert.match(exportToCsv(exported.food_entries), /"'=1\+2"/);
  assert.doesNotMatch(JSON.stringify(exported), /Other person's food|tokenHash|sessionToken/);
});
