/**
 * FitApp — notification preferences: pure resolution rules and the notify()
 * gate on a real temporary database.
 */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { eq } from "drizzle-orm";
import {
  isNotificationEnabled,
  parseNotificationPrefs,
  resolveNotificationPrefs,
} from "../src/lib/server/notify-types.ts";
import { migrateTestDb } from "./helpers.ts";

describe("parseNotificationPrefs", () => {
  it("defaults everything on for empty or unreadable storage", () => {
    assert.deepEqual(parseNotificationPrefs(null), {});
    assert.deepEqual(parseNotificationPrefs(""), {});
    assert.deepEqual(parseNotificationPrefs("not json"), {});
    assert.deepEqual(parseNotificationPrefs("[1,2]"), {});
  });

  it("keeps boolean switches only", () => {
    assert.deepEqual(parseNotificationPrefs('{"goal_achieved":false,"x":1,"weekly_report":true}'), {
      goal_achieved: false,
      weekly_report: true,
    });
  });
});

describe("isNotificationEnabled / resolveNotificationPrefs", () => {
  it("absent means on, explicit false means off", () => {
    assert.equal(isNotificationEnabled({}, "goal_achieved"), true);
    assert.equal(isNotificationEnabled({ goal_achieved: false }, "goal_achieved"), false);
    assert.equal(isNotificationEnabled({ goal_achieved: true }, "goal_achieved"), true);
  });

  it("unknown types (like the test ping) always pass", () => {
    assert.equal(isNotificationEnabled({ test: false }, "test"), true);
  });

  it("resolves every known type to a concrete switch", () => {
    const resolved = resolveNotificationPrefs({ weekly_report: false });
    assert.equal(resolved.weekly_report, false);
    assert.equal(resolved.goal_achieved, true);
    assert.equal(resolved.milestone_reached, true);
  });
});

describe("notify() respects the switches", () => {
  let notify: typeof import("../src/lib/server/notify.ts").notify;
  let db: typeof import("../src/db/index.ts").db;
  let schema: typeof import("../src/db/schema.ts").schema;
  let userId: number;

  before(async () => {
    await migrateTestDb();
    notify = (await import("../src/lib/server/notify.ts")).notify;
    db = (await import("../src/db/index.ts")).db;
    schema = (await import("../src/db/schema.ts")).schema;
    const [user] = await db
      .insert(schema.users)
      .values({
        language: "en",
        name: "PrefsTester",
        email: "prefs@fitapp.invalid",
        username: "prefstester",
        displayUsername: "PrefsTester",
        notificationPrefs: JSON.stringify({ goal_achieved: false }),
      })
      .returning({ id: schema.users.id });
    userId = user?.id as number;
  });

  it("drops a muted type on every channel", async () => {
    const result = await notify(userId, {
      type: "goal_achieved",
      title: "Goal",
      message: "Almost there",
      channels: ["bell"],
    });
    assert.deepEqual(result, { bell: false, push: false, shoutrrr: false });
    const rows = await db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.userId, userId));
    assert.equal(rows.length, 0);
  });

  it("delivers an enabled type to the bell", async () => {
    const result = await notify(userId, {
      type: "weekly_report",
      title: "Weekly report",
      message: "Your week in one page",
      channels: ["bell"],
    });
    assert.equal(result.bell, true);
    const rows = await db
      .select()
      .from(schema.notifications)
      .where(eq(schema.notifications.userId, userId));
    assert.equal(rows.length, 1);
  });
});
