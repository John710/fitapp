import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { it } from "node:test";
import { NextRequest } from "next/server";
import { calculateNutritionTarget } from "../src/lib/server/nutrition-targets/calculator.ts";
import { calculationInput } from "../src/lib/server/nutrition-targets/schemas.ts";
import { migrateTestDb } from "./helpers.ts";

const profile = {
  sex: "male" as const,
  birth_date: "1986-12-27",
  height_cm: 180,
  activity_level: "moderate" as const,
  timezone: "UTC",
  onboarding_completed_at: null,
};
const maintain = { direction: "maintain", preset: "balanced", weight_kg: 80 } as const;

it("uses the age on the local calendar day and calculates energy and the selected macro split", () => {
  const result = calculateNutritionTarget(profile, "2026-12-27", maintain, 75);
  assert.deepEqual(result.preview, {
    floor_applied: false,
    values: { kcal: 2680, protein_g: 168, carbs_g: 302, fat_g: 89 },
  });
  assert.equal(result.snapshot?.age_years, 40);
  const gain = calculateNutritionTarget(
    profile,
    "2026-12-26",
    {
      ...maintain,
      direction: "gain",
      rate_kg_per_week: 0.5,
      preset: "custom",
      shares: { protein: 30, carbs: 40, fat: 30 },
    },
    null,
  );
  assert.equal(gain.snapshot?.age_years, 39);
  assert.equal(gain.preview?.values.kcal, 3240);
  assert.equal(gain.preview?.values.carbs_g, 324);
});

it("validates calculator inputs and applies age, weight-loss and calorie limits", () => {
  const loss = { direction: "lose", preset: "balanced", rate_kg_per_week: 1 } as const;
  const female = {
    ...profile,
    sex: "female" as const,
    height_cm: 160,
    activity_level: "sedentary" as const,
  };
  assert.equal(calculateNutritionTarget(female, "2026-12-27", loss, 55).preview?.values.kcal, 1200);
  assert.equal(
    calculateNutritionTarget(female, "2026-12-27", loss, 55).preview?.floor_applied,
    true,
  );
  assert.equal(
    calculateNutritionTarget(female, "2026-12-27", loss, 45).error,
    "nutritionTargets.lossUnavailable",
  );
  assert.equal(
    calculateNutritionTarget({ ...profile, birth_date: "2008-01-01" }, "2026-12-27", maintain, null)
      .error,
    "nutritionTargets.ageUnsupported",
  );
  assert.equal(calculationInput.safeParse({ ...loss, rate_kg_per_week: 1.1 }).success, false);
  assert.equal(
    calculationInput.safeParse({
      ...maintain,
      preset: "custom",
      shares: { protein: 50, carbs: 50, fat: 1 },
    }).success,
    false,
  );
});

it("keeps dated targets private and only stores a current calculation after confirmation", async () => {
  await migrateTestDb();
  const { db, schema } = await import("../src/db/index.ts");
  const { POST: calculate } = await import(
    "../src/app/api/v1/nutrition-targets/calculate/route.ts"
  );
  const { GET, PUT } = await import("../src/app/api/v1/nutrition-targets/route.ts");
  const { saveHealthProfile } = await import("../src/lib/server/health-profile/store.ts");
  const ownerToken = "a".repeat(64);
  const otherToken = "b".repeat(64);
  const users = await db
    .insert(schema.users)
    .values([
      { name: "Owner", username: "owner", email: "owner@fitapp.invalid", language: "en" },
      { name: "Other", username: "other", email: "other@fitapp.invalid", language: "en" },
    ])
    .returning({ id: schema.users.id });
  await db.insert(schema.apiTokens).values(
    [ownerToken, otherToken].map((token, index) => ({
      name: "test",
      userId: users[index].id,
      tokenHash: createHash("sha256").update(token).digest("hex"),
    })),
  );

  function request(method = "GET", body?: unknown, token = ownerToken, date?: string) {
    const url = new URL("/api/v1/nutrition-targets", "http://localhost:6254");
    if (date) url.searchParams.set("date", date);
    return new NextRequest(url, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  assert.equal((await GET(request("GET", undefined, ""))).status, 401);
  assert.equal((await calculate(request("POST", maintain))).status, 422);
  await saveHealthProfile(users[0].id, profile);
  const manual = {
    source: "manual",
    kcal: 1900.3,
    carbs_g: 200,
    fat_g: 60,
    protein_g: 150,
    fiber_g: 25,
  };
  const old = await PUT(request("PUT", { ...manual, effective_from: "2020-01-01" }));
  assert.equal(old.status, 200);
  assert.equal((await GET(request("GET", undefined, ownerToken, "2019-12-31"))).status, 200);
  assert.equal(
    (await (await GET(request("GET", undefined, ownerToken, "2019-12-31"))).json()).current,
    null,
  );
  const current = await (await GET(request())).json();
  assert.equal(current.current.kcal, 1900.3);
  await db.insert(schema.weightEntries).values([
    { userId: users[0].id, measuredOn: current.today, weightKg: "45.0" },
    { userId: users[1].id, measuredOn: current.today, weightKg: "49.0" },
    { userId: users[0].id, measuredOn: "9999-12-31", weightKg: "47.0" },
  ]);
  const savedWeight = await (await GET(request())).json();
  assert.equal(savedWeight.latest_weight_kg, 45);

  const previewResponse = await calculate(request("POST", maintain));
  assert.equal(previewResponse.status, 200);
  assert.equal(previewResponse.headers.get("cache-control"), "private, no-store");
  const preview = await previewResponse.json();
  assert.equal((await db.select().from(schema.nutritionTargets)).length, 1);

  const calculated = { source: "calculated", calculation: maintain, expected: preview.values };
  const stale = await PUT(
    request("PUT", { ...calculated, expected: { ...preview.values, kcal: 100 } }),
  );
  assert.equal(stale.status, 409);
  assert.equal((await db.select().from(schema.nutritionTargets)).length, 1);
  const saved = await PUT(request("PUT", calculated));
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), {
    ...preview.values,
    effective_from: current.today,
    source: "calculated",
    fiber_g: null,
  });
  const stored = await db.select().from(schema.nutritionTargets);
  assert.equal(
    JSON.parse(stored.find((row) => row.source === "calculated")?.calcInputs ?? "").formula,
    "mifflin-st-jeor-v1",
  );
  assert.equal(
    (await (await GET(request("GET", undefined, ownerToken, "2020-01-02"))).json()).current.kcal,
    1900.3,
  );

  assert.equal((await PUT(request("PUT", { ...manual, kcal: 1901 }))).status, 200);
  const updated = await (await GET(request())).json();
  assert.equal(updated.history.length, 2);
  assert.equal(updated.current.kcal, 1901);
  const other = await (await GET(request("GET", undefined, otherToken))).json();
  assert.deepEqual(other.history, []);
  assert.equal(other.latest_weight_kg, 49);
});
