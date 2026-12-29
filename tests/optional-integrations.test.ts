import assert from "node:assert/strict";
import { it } from "node:test";
import { migrateTestDb } from "./helpers.ts";

it("normalizes provider data and handles duplicate Telegram updates with account isolation", async () => {
  await migrateTestDb();
  const { db, schema } = await import("../src/db/index.ts");
  const { insertReturning } = await import("../src/db/helpers.ts");
  const { parseStravaActivity, parseWithingsWeights } = await import(
    "../src/lib/server/provider-api.ts"
  );
  const { handleTelegramUpdate } = await import("../src/lib/server/telegram.ts");
  const { getWaterDay } = await import("../src/lib/server/wellbeing/hydration.ts");
  const { reminderInput, reminderSlot } = await import("../src/lib/server/reminders.ts");
  const { acceptsTelegramWebhook } = await import("../src/lib/server/telegram.ts");
  const strava = parseStravaActivity(
    {
      id: 123,
      start_date: "2026-03-07T22:30:00Z",
      moving_time: 1825,
      sport_type: "Run",
      distance: 6200,
      average_heartrate: 80.4,
      map: { summary_polyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@" },
    },
    "Europe/Moscow",
  );
  assert.ok(strava);
  assert.equal(strava.performed_on, "2026-03-08");
  assert.equal(strava.kind, "run");
  assert.equal(strava.distance_km, 6.2);
  assert.ok(strava.route_polyline);
  const weights = parseWithingsWeights(
    {
      measuregrps: [
        {
          date: Date.parse("2026-03-07T22:30:00Z") / 1000,
          measures: [{ type: 1, unit: -3, value: 78210 }],
        },
      ],
    },
    "Europe/Moscow",
  );
  assert.equal(weights.weights[0].amount, 78.21);
  assert.equal(weights.weights[0].day, "2026-03-08");

  const owner = await insertReturning(
    schema.users,
    { name: "Owner", username: "integrations", email: "integrations@fitapp.invalid" },
    schema.users.id,
  );
  const other = await insertReturning(
    schema.users,
    { name: "Other", username: "other", email: "other@fitapp.invalid" },
    schema.users.id,
  );
  await db.insert(schema.telegramLinks).values({ userId: owner.id, chatId: "12345" });
  const reply: string[] = [];
  async function send(_chat: string, value: string) {
    reply.push(value);
    return true;
  }
  const update = {
    update_id: 1,
    message: { chat: { id: 12345, type: "private" }, text: "/water 350" },
  };
  await handleTelegramUpdate(update, send);
  await handleTelegramUpdate(update, send);
  await handleTelegramUpdate(
    { ...update, update_id: 2, message: { ...update.message, chat: { id: 12345, type: "group" } } },
    send,
  );
  assert.equal(reply.length, 1);
  const { getTargetContext } = await import("../src/lib/server/nutrition-targets/store.ts");
  const { today } = await getTargetContext(owner.id);
  assert.equal((await getWaterDay(owner.id, today, today)).total_ml, 350);
  assert.equal((await getWaterDay(other.id, today, today)).total_ml, 0);
  assert.equal(acceptsTelegramWebhook(null), false);

  const reminder = reminderInput.parse({
    kind: "water",
    time_local: "09:00",
    settings: { to: "11:00", every_minutes: 30 },
  });
  assert.equal(reminderSlot({ ...reminder, id: 1 }, "10:30", "2026-03-08"), "1030");
  assert.equal(reminderSlot({ ...reminder, id: 1 }, "10:31", "2026-03-08"), null);
});
