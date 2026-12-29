import assert from "node:assert/strict";
import { it } from "node:test";
import { migrateTestDb } from "./helpers.ts";

it("updates Home Assistant daily totals without adding duplicates or overwriting manual health data", async () => {
  await migrateTestDb();
  const { schema } = await import("../src/db/index.ts");
  const { insertReturning } = await import("../src/db/helpers.ts");
  const { healthInput, readDailyHealthMetric, saveDailyHealthMetric } = await import(
    "../src/lib/server/health-metrics.ts"
  );
  const { saveCheckin } = await import("../src/lib/server/wellbeing/checkins.ts");
  const user = await insertReturning(
    schema.users,
    { name: "Owner", username: "owner", email: "owner@fitapp.invalid" },
    schema.users.id,
  );
  const other = await insertReturning(
    schema.users,
    { name: "Other", username: "other", email: "other@fitapp.invalid" },
    schema.users.id,
  );
  const date = "2026-03-08";
  const first = healthInput.parse({
    source: "home_assistant",
    daily: [{ date, steps: 3812, active_kcal: 125.75, resting_hr: 59 }],
  });
  await saveCheckin(user.id, date, { resting_hr: 62 });
  await saveDailyHealthMetric(user.id, first.daily[0], first.source);
  await saveDailyHealthMetric(user.id, first.daily[0], first.source);
  await saveDailyHealthMetric(user.id, { date, steps: 4205 }, first.source);
  assert.deepEqual(await readDailyHealthMetric(user.id, date), {
    date,
    steps: 4205,
    steps_source: "home_assistant",
    resting_hr: 62,
    active_kcal: 125.75,
    total_kcal: null,
    stress_avg: null,
    spo2_avg: null,
  });
  assert.equal(await readDailyHealthMetric(other.id, date), null);
  const { importActivity, listActivity, saveManualSteps } = await import(
    "../src/lib/server/activity.ts"
  );
  await saveManualSteps(user.id, date, 5000);
  await saveDailyHealthMetric(user.id, { date, steps: 4900 }, first.source);
  assert.equal((await readDailyHealthMetric(user.id, date))?.steps, 5000);
  const activity = {
    performed_on: date,
    duration_min: 30,
    kind: "walk" as const,
    external_id: "ha-run-1",
    route_polyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@",
  };
  await importActivity(user.id, first.source, activity);
  await importActivity(user.id, first.source, { ...activity, duration_min: 31 });
  const items = await listActivity(user.id, date, date);
  assert.equal(items.length, 1);
  assert.equal(items[0].duration_min, 31);
  assert.equal((await listActivity(other.id, date, date)).length, 0);
  assert.equal(
    healthInput.safeParse({ ...first, daily: [...first.daily, ...first.daily] }).success,
    false,
  );
  assert.equal(healthInput.safeParse({ ...first, daily: [{ date, steps: -1 }] }).success, false);
  assert.equal(
    healthInput.safeParse({ ...first, daily: [{ date, sensor: "steps" }] }).success,
    false,
  );
});
