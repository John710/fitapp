import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { it } from "node:test";
import { migrateTestDb } from "./helpers.ts";

it("imports an owner-selected daily steps sensor without overwriting manual steps or accepting stale data", async () => {
  const token = "home-assistant-fixture-token";
  const entity = "sensor.phone_daily_steps";
  const reading = {
    entity_id: entity,
    state: "4321",
    last_updated: new Date().toISOString(),
    attributes: { unit_of_measurement: "steps" },
  };
  const calories = {
    ...reading,
    entity_id: "sensor.daily_active_calories",
    state: "280.5",
    attributes: { unit_of_measurement: "kcal" },
  };
  const server = createServer((request, response) => {
    if (request.headers.authorization !== `Bearer ${token}`) {
      response.writeHead(401).end();
      return;
    }
    response.setHeader("Content-Type", "application/json");
    if (request.url === "/api/") {
      response.end(JSON.stringify({ message: "API running" }));
    } else if (request.url === "/api/states") {
      response.end(
        JSON.stringify([
          reading,
          calories,
          {
            ...reading,
            entity_id: "sensor.temperature",
            attributes: { unit_of_measurement: "°C" },
          },
        ]),
      );
    } else if (request.url === `/api/states/${entity}`) {
      response.end(JSON.stringify(reading));
    } else if (request.url === "/api/states/sensor.daily_active_calories") {
      response.end(JSON.stringify(calories));
    } else {
      response.writeHead(404).end();
    }
  }).listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    process.env.HOME_ASSISTANT_URL = `http://127.0.0.1:${address.port}`;
    await migrateTestDb();
    const { db, schema } = await import("../src/db/index.ts");
    const { insertReturning } = await import("../src/db/helpers.ts");
    const service = await import("../src/lib/server/home-assistant.ts");
    const { readDailyHealthMetric } = await import("../src/lib/server/health-metrics.ts");
    const { eq } = await import("drizzle-orm");
    const [{ id: owner }, { id: other }] = await Promise.all(
      ["owner", "other"].map((name) =>
        insertReturning(schema.users, { name, email: `${name}@example.com` }, schema.users.id),
      ),
    );
    await service.saveHomeAssistantToken(owner, token);
    assert.equal((await service.homeAssistantState(owner)).tokenSaved, true);
    assert.equal((await service.homeAssistantState(owner)).sensors, null);
    const [option] = (await service.homeAssistantSensors(owner)).steps;
    assert.equal(option.id, entity);
    assert.equal(option.kind, "dailySteps");
    await assert.rejects(
      service.connectHomeAssistant(
        owner,
        { steps: entity, active_kcal: calories.entity_id },
        "wrong-token",
      ),
      {
        reason: "credentials",
      },
    );
    await service.connectHomeAssistant(owner, { steps: entity, active_kcal: calories.entity_id });
    const [saved] = await db.select().from(schema.homeAssistantConnections);
    assert.ok(saved && !saved.tokenEncrypted.includes(token));
    assert.equal((await service.homeAssistantSensors(owner)).steps[0]?.id, entity);
    await assert.rejects(service.homeAssistantSensors(other), { reason: "credentials" });
    const { date } = await service.syncHomeAssistant(owner);
    assert.equal((await readDailyHealthMetric(owner, date))?.steps, 4321);
    assert.equal((await readDailyHealthMetric(owner, date))?.active_kcal, 280.5);
    assert.equal(await readDailyHealthMetric(other, date), null);
    const { getDashboardTrends } = await import("../src/lib/server/dashboard-trends.ts");
    assert.equal((await getDashboardTrends(owner, 7)).days.at(-1)?.values.steps, 4321);
    assert.equal((await getDashboardTrends(owner, 7)).days.at(-1)?.values.activeKcal, 280.5);
    assert.equal((await getDashboardTrends(other, 7)).days.at(-1)?.values.steps, null);

    reading.state = "5000";
    await service.syncAllHomeAssistant();
    assert.equal((await readDailyHealthMetric(owner, date))?.steps, 5000);
    await db
      .update(schema.dailyMetrics)
      .set({ steps: 5100, stepsSource: "manual" })
      .where(eq(schema.dailyMetrics.userId, owner));
    await service.syncHomeAssistant(owner);
    assert.equal((await readDailyHealthMetric(owner, date))?.steps, 5100);
    reading.last_updated = "2000-01-01T10:00:00Z";
    await service.syncHomeAssistant(owner);
    assert.equal((await service.homeAssistantState(owner)).lastError, "partial");
    calories.last_updated = reading.last_updated;
    await assert.rejects(service.syncHomeAssistant(owner), { reason: "stale" });
    assert.equal((await service.homeAssistantState(owner)).lastError, "stale");
    await service.disconnectHomeAssistant(owner);
    assert.equal((await service.homeAssistantState(owner)).sensors, null);
    assert.equal((await readDailyHealthMetric(owner, date))?.steps, 5100);
  } finally {
    server.close();
  }
});
