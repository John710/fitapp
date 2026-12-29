import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { it } from "node:test";
import { NextRequest } from "next/server";
import { migrateTestDb } from "./helpers.ts";

it("keeps manual diary entries private, retries safe, and totals tied to the selected date", async () => {
  await migrateTestDb();
  const { db, schema } = await import("../src/db/index.ts");
  const { GET, POST } = await import("../src/app/api/v1/food-entries/route.ts");
  const { POST: repeat } = await import("../src/app/api/v1/food-entries/repeat/route.ts");
  const { saveDiaryMode } = await import("../src/lib/server/food-diary/day-modes.ts");
  const { PATCH, DELETE } = await import("../src/app/api/v1/food-entries/[id]/route.ts");
  const { saveNutritionTarget } = await import("../src/lib/server/nutrition-targets/store.ts");
  const ownerToken = "a".repeat(64);
  const otherToken = "b".repeat(64);
  const [owner, other] = await db
    .insert(schema.users)
    .values([
      { name: "Owner", username: "owner", email: "owner@fitapp.invalid", language: "en" },
      { name: "Other", username: "other", email: "other@fitapp.invalid", language: "en" },
    ])
    .returning({ id: schema.users.id });
  await db.insert(schema.apiTokens).values([
    {
      userId: owner.id,
      name: "test",
      tokenHash: createHash("sha256").update(ownerToken).digest("hex"),
    },
    {
      userId: other.id,
      name: "test",
      tokenHash: createHash("sha256").update(otherToken).digest("hex"),
    },
  ]);
  const date = "2024-02-29";
  const next = "2024-03-01";
  const target = {
    kcal: 2000,
    protein_g: 90,
    carbs_g: 150,
    fat_g: 55,
    source: "manual" as const,
    fiber_g: null,
  };
  await saveNutritionTarget(owner.id, { ...target, effective_from: date }, null);
  await saveNutritionTarget(owner.id, { ...target, kcal: 1950, effective_from: next }, null);

  function request(method = "GET", body?: unknown, token = ownerToken, day = date) {
    const url = new URL("/api/v1/food-entries", "http://localhost:6254");
    if (day) url.searchParams.set("date", day);
    return new NextRequest(url, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  const input = {
    logged_on: date,
    meal_slot: "breakfast",
    name: "Oats",
    kcal: 0.1,
    protein_g: 3.2,
    carbs_g: 3.56,
    fat_g: 0.2,
    request_id: "c42d6cff-bbb2-45c1-aad8-dc61cdfea4bd",
  };
  assert.equal((await GET(request("GET", undefined, ""))).status, 401);
  assert.equal((await GET(request("GET", undefined, ownerToken, "2024-02-30"))).status, 400);
  assert.equal((await POST(request("POST", { ...input, kcal: -1 }))).status, 400);
  assert.equal((await POST(request("POST", { ...input, source: "recipe" }))).status, 400);

  const responses = await Promise.all([POST(request("POST", input)), POST(request("POST", input))]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 201]);
  const [created, replay] = await Promise.all(responses.map((response) => response.json()));
  assert.equal(created.id, replay.id);
  assert.equal(created.quantity_g, null);
  const params = { params: Promise.resolve({ id: String(created.id) }) };
  assert.equal(
    (await PATCH(request("PATCH", { name: "Elsewhere" }, otherToken), params)).status,
    404,
  );
  assert.equal((await DELETE(request("DELETE", undefined, otherToken), params)).status, 404);

  const second = await POST(
    request("POST", {
      ...input,
      name: "Milk",
      quantity_g: 50,
      kcal: 0.2,
      request_id: undefined,
    }),
  );
  assert.equal(second.status, 201);
  const response = await GET(request());
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const summary = await response.json();
  assert.equal(summary.entries.length, 2);
  assert.equal(summary.totals.kcal, 0.3);
  assert.equal(summary.totals.carbs_g, 7.12);
  assert.equal(summary.target.kcal, 2000);
  const nextDay = await (await GET(request("GET", undefined, ownerToken, next))).json();
  assert.equal(nextDay.target.kcal, 1950);
  assert.equal(nextDay.totals.kcal, 0);
  const privateDay = await (await GET(request("GET", undefined, otherToken))).json();
  assert.deepEqual(privateDay.entries, []);
  assert.equal(privateDay.target, null);

  const copy = {
    date: next,
    meal: "breakfast",
    request_id: "77cb9539-17dd-42e5-84ec-55a1141d076f",
  };
  assert.equal((await repeat(request("POST", copy, otherToken))).status, 422);
  await saveDiaryMode(owner.id, next, "break");
  assert.equal((await repeat(request("POST", copy))).status, 422);
  await saveDiaryMode(owner.id, next, "normal");
  const copies = await Promise.all([repeat(request("POST", copy)), repeat(request("POST", copy))]);
  for (const result of copies) {
    assert.equal(result.status, 200);
    const copied = await result.json();
    assert.equal(copied.totals.kcal, 0.3);
    assert.deepEqual(
      copied.entries.map(({ name }: { name: string }) => name),
      ["Oats", "Milk"],
    );
  }

  const edited = await PATCH(request("PATCH", { meal_slot: "snack", quantity_g: 120 }), params);
  assert.equal(edited.status, 200);
  assert.equal((await edited.json()).quantity_g, 120);
  const cleared = await PATCH(request("PATCH", { quantity_g: null }), params);
  assert.equal(cleared.status, 200);
  assert.equal((await cleared.json()).meal_slot, "snack");
  assert.equal((await DELETE(request("DELETE"), params)).status, 204);
  assert.equal((await (await GET(request())).json()).totals.kcal, 0.2);
});
