import assert from "node:assert/strict";
import { it } from "node:test";
import type { TelegramMarkup, TelegramReply } from "../src/lib/server/telegram-menu.ts";
import { migrateTestDb } from "./helpers.ts";

it("links a private chat, serves the menu and safely handles Telegram quick entries", async () => {
  process.env.TELEGRAM_BOT_TOKEN = "777:telegram-menu-fixture";
  process.env.TELEGRAM_BOT_USERNAME = "fitmenu_fixture_bot";
  process.env.BETTER_AUTH_URL = "https://fitapp.example.invalid";
  await migrateTestDb();
  const { db, schema } = await import("../src/db/index.ts");
  const { getTargetContext } = await import("../src/lib/server/nutrition-targets/store.ts");
  const { handleTelegramUpdate, makeTelegramCode } = await import("../src/lib/server/telegram.ts");
  const { getWaterDay } = await import("../src/lib/server/wellbeing/hydration.ts");
  const { getSleep, saveSleep } = await import("../src/lib/server/wellbeing/checkins.ts");
  const [owner] = await db
    .insert(schema.users)
    .values({
      name: "Owner",
      username: "bot_menu",
      email: "bot-menu@fitapp.invalid",
      language: "en",
    })
    .returning({ id: schema.users.id });
  const link = await makeTelegramCode(owner.id);
  assert.ok(link);
  const code = new URL(link.url).searchParams.get("start");
  assert.ok(code);

  const chat = { id: 12345, type: "private" };
  const sent: { text: string; markup?: TelegramMarkup }[] = [];
  const edited: TelegramReply[] = [];
  const acknowledgements: string[] = [];
  const send = async (id: string, text: string, markup?: TelegramMarkup) => {
    assert.equal(id, String(chat.id));
    sent.push({ text, markup });
    return true;
  };
  const callbacks = {
    async acknowledge(id: string) {
      acknowledgements.push(id);
    },
    async edit(id: string, messageId: number, reply: TelegramReply) {
      assert.equal(id, String(chat.id));
      assert.equal(messageId, 20);
      edited.push(reply);
      return true;
    },
  };
  const handle = (update: unknown) => handleTelegramUpdate(update, send, callbacks);
  const press = (id: number, data: string, sender = chat.id) => ({
    update_id: id,
    callback_query: {
      id: String(id),
      data,
      from: { id: sender },
      message: { chat, message_id: 20 },
    },
  });
  const promptMessage = (prompt: { text: string }) => ({
    date: Math.floor(Date.now() / 1000),
    from: { id: 777, is_bot: true },
    text: prompt.text,
  });

  await handle({ update_id: 1, message: { chat, text: `/start ${code}` } });
  const linked = sent.at(-1);
  assert.ok(linked?.markup && "keyboard" in linked.markup);
  assert.equal(linked.markup.is_persistent, true);
  const labels = linked.markup.keyboard.flat().map(({ text }) => text);
  const waterButton = labels.find((label) => label.includes("Water"));
  const workoutsButton = labels.find((label) => label.includes("Workouts"));
  assert.ok(waterButton && workoutsButton);
  assert.ok(labels.every((label) => !label.includes("+250")));
  await handle(press(2, "nav:today"));
  assert.match(sent.at(-1)?.text ?? "", /Today/);
  assert.equal(edited.length, 0);
  assert.deepEqual(acknowledgements, ["2"]);

  await handle(press(3, "water:250", chat.id + 1));
  await handle({ update_id: 4, message: { chat, text: waterButton } });
  const waterPrompt = sent.at(-1);
  assert.ok(waterPrompt?.markup && "force_reply" in waterPrompt.markup);
  const { today } = await getTargetContext(owner.id);
  assert.equal((await getWaterDay(owner.id, today, today)).total_ml, 0);
  const waterReply = promptMessage(waterPrompt);
  await handle({ update_id: 5, message: { chat, text: "0", reply_to_message: waterReply } });
  assert.deepEqual(sent.at(-1), waterPrompt);
  assert.equal((await getWaterDay(owner.id, today, today)).total_ml, 0);
  const waterUpdate = {
    update_id: 6,
    message: { chat, text: "375", reply_to_message: waterReply },
  };
  await handle(waterUpdate);
  await handle(waterUpdate);
  assert.equal((await getWaterDay(owner.id, today, today)).total_ml, 375);
  await handle({ update_id: 7, message: { chat, text: "💧 +250 мл" } });
  assert.deepEqual(sent.at(-1), waterPrompt);
  assert.equal((await getWaterDay(owner.id, today, today)).total_ml, 375);

  await handle(press(8, "prompt:weight"));
  const prompt = sent.at(-1);
  assert.ok(prompt?.markup && "force_reply" in prompt.markup);
  await handle({
    update_id: 9,
    message: { chat, text: "72,5", reply_to_message: promptMessage(prompt) },
  });
  assert.equal(Number((await db.select().from(schema.weightEntries))[0]?.weightKg), 72.5);

  await saveSleep(owner.id, today, "UTC", { duration_min: 480 }, "home_assistant");
  await handle({ update_id: 10, message: { chat, text: "/sleep 400" } });
  assert.equal((await getSleep(owner.id, today))?.duration_min, 480);
  assert.match(sent.at(-1)?.text ?? "", /already logged/i);

  await handle(press(11, "nav:log"));
  const logMenu = edited.at(-1);
  assert.ok(logMenu?.markup && "inline_keyboard" in logMenu.markup);
  assert.deepEqual(
    logMenu.markup.inline_keyboard
      .flat()
      .flatMap((button) => ("callback_data" in button ? [button.callback_data] : [])),
    ["prompt:weight", "prompt:sleep", "prompt:food", "nav:menu"],
  );
  const [plan] = await db
    .insert(schema.workoutPlans)
    .values({ userId: owner.id, name: "Fixture plan" })
    .returning({ id: schema.workoutPlans.id });
  const [cycle] = await db
    .insert(schema.cycles)
    .values({
      userId: owner.id,
      planId: plan.id,
      name: "Fixture cycle",
      startDate: today,
      weeks: 4,
      status: "active",
    })
    .returning({ id: schema.cycles.id });
  await db.insert(schema.scheduledWorkouts).values({
    userId: owner.id,
    cycleId: cycle.id,
    name: "Evening strength",
    scheduledOn: today,
    weekNumber: 1,
    status: "planned",
  });
  await db
    .insert(schema.workoutSessions)
    .values({ userId: owner.id, name: "Morning strength", performedOn: today });
  await db
    .insert(schema.activityEntries)
    .values({ userId: owner.id, kind: "cycle", performedOn: today, durationMin: 30 });
  await handle({ update_id: 12, message: { chat, text: workoutsButton } });
  const workouts = sent.at(-1);
  assert.match(workouts?.text ?? "", /Planned\n• Evening strength/);
  assert.match(workouts?.text ?? "", /Completed\n• Morning strength/);
  assert.match(workouts?.text ?? "", /30 min/);
  assert.ok(workouts?.markup && "inline_keyboard" in workouts.markup);
  const urls = workouts.markup.inline_keyboard
    .flat()
    .flatMap((button) => ("url" in button ? [button.url] : []));
  assert.deepEqual(urls, [
    "https://fitapp.example.invalid/workouts",
    "https://fitapp.example.invalid/cardio",
  ]);
});
