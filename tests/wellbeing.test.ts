import assert from "node:assert/strict";
import { it } from "node:test";
import { migrateTestDb } from "./helpers.ts";

it("isolates dated water, marks, check-ins, body measurements and photos by account", async () => {
  await migrateTestDb();
  const { db, schema } = await import("../src/db/index.ts");
  const { insertReturning } = await import("../src/db/helpers.ts");
  const { addWater, getWaterDay, saveWaterTarget } = await import(
    "../src/lib/server/wellbeing/hydration.ts"
  );
  const {
    listHabits,
    listSupplements,
    saveHabit,
    saveSupplement,
    setHabitMark,
    setSupplementMark,
    weeklyHabitStreak,
  } = await import("../src/lib/server/wellbeing/activity.ts");
  const { addSleepDuration, getCheckin, getSleep, saveCheckin, saveSleep } = await import(
    "../src/lib/server/wellbeing/checkins.ts"
  );
  const {
    createProgressPhoto,
    getComposition,
    listMeasurements,
    readProgressPhoto,
    removeProgressPhoto,
    saveComposition,
    saveMeasurements,
  } = await import("../src/lib/server/wellbeing/body.ts");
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
  const day = "2026-03-08";
  await saveWaterTarget(owner.id, "2026-03-07", 250);
  await saveWaterTarget(owner.id, day, 500);
  await addWater(owner.id, "2026-03-07", 250);
  const requestId = "c42d6cff-bbb2-45c1-aad8-dc61cdfea4bd";
  const added = await addWater(owner.id, day, 250, requestId);
  assert.equal((await addWater(owner.id, day, 250, requestId)).id, added.id);
  assert.equal((await getWaterDay(owner.id, day, day)).total_ml, 250);
  assert.equal((await getWaterDay(owner.id, day, day)).streak.current, 1);
  assert.equal((await getWaterDay(other.id, day, day)).target_ml, null);

  const habit = await saveHabit(owner.id, {
    name: "Reading",
    target_type: "weekly",
    weekly_target: 2,
  });
  assert.ok(habit);
  assert.equal(await setHabitMark(other.id, habit.id, day, true), false);
  for (const date of ["2026-03-03", day]) await setHabitMark(owner.id, habit.id, date, true);
  assert.equal((await listHabits(owner.id, day, day))[0].streak.current, 1);
  assert.equal(weeklyHabitStreak("2026-03-09", ["2026-03-03", day], 2).current, 1);
  const supplement = await saveSupplement(owner.id, { name: "Personal reminder" });
  assert.ok(supplement);
  assert.equal(await setSupplementMark(other.id, supplement.id, day, true), false);
  await setSupplementMark(owner.id, supplement.id, day, true);
  assert.equal((await listSupplements(owner.id, day))[0].marked, true);

  assert.equal(
    await saveSleep(owner.id, day, "America/New_York", {
      bedtime_at: "2026-03-07T23:00:00-05:00",
      wake_at: "2026-03-08T07:00:00-04:00",
    }),
    true,
  );
  assert.equal((await getSleep(owner.id, day))?.duration_min, 420);
  assert.equal(await getSleep(other.id, day), null);
  assert.equal(await addSleepDuration(owner.id, day, 60), false);
  await saveSleep(other.id, day, "UTC", { duration_min: 360 }, "home_assistant");
  const imported = await getSleep(other.id, day);
  assert.equal(imported?.source, "home_assistant");
  assert.ok(imported.updated_at);
  assert.equal(await addSleepDuration(other.id, day, 60), false);
  assert.deepEqual(await getSleep(other.id, day), imported);
  const nextDay = "2026-03-09";
  assert.equal(await addSleepDuration(owner.id, nextDay, 450), true);
  assert.equal((await getSleep(owner.id, nextDay))?.duration_min, 450);
  await saveCheckin(owner.id, day, { mood: 4, resting_hr: 61 });
  await saveCheckin(owner.id, day, { note: "Private" });
  assert.equal((await getCheckin(owner.id, day))?.mood, 4);
  assert.equal((await getCheckin(owner.id, day))?.resting_hr, 61);
  assert.equal(await getCheckin(other.id, day), null);

  await saveMeasurements(owner.id, day, { waist: 84.2, neck: 38 });
  await saveMeasurements(owner.id, day, { waist: 84.3 });
  assert.deepEqual(await listMeasurements(owner.id, day, day), [
    { measured_on: day, site: "waist", value_cm: 84.3 },
  ]);
  await saveComposition(owner.id, day, { body_fat_pct: 19.5, muscle_pct: null });
  assert.equal((await getComposition(owner.id, day))?.body_fat_pct, 19.5);
  assert.equal(await getComposition(other.id, day), null);
  const fixture = Buffer.from([255, 216, 255, 192, 0, 9, 8, 0, 1, 0, 1, 1, 17, 255, 217]);
  assert.equal(
    await createProgressPhoto(owner.id, day, "front", Buffer.from("not an image")),
    null,
  );
  const photo = await createProgressPhoto(owner.id, day, "front", fixture);
  assert.ok(photo);
  assert.equal(await readProgressPhoto(other.id, photo.id), null);
  assert.equal(await removeProgressPhoto(other.id, photo.id), false);
  assert.deepEqual((await readProgressPhoto(owner.id, photo.id))?.bytes, fixture);
  assert.equal(await removeProgressPhoto(owner.id, photo.id), true);
  assert.equal(await readProgressPhoto(owner.id, photo.id), null);
  assert.equal((await db.select().from(schema.progressPhotos)).length, 0);
});
