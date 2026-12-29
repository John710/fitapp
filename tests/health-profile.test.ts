import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { it } from "node:test";
import { NextRequest } from "next/server";
import { migrateTestDb } from "./helpers.ts";

it("keeps health profiles private, validates updates and preserves onboarding on repeated saves", async () => {
  await migrateTestDb();
  const { db, schema } = await import("../src/db/index.ts");
  const { GET, PUT } = await import("../src/app/api/v1/profile/route.ts");
  const ownerToken = "a".repeat(64);
  const otherToken = "b".repeat(64);

  for (const [username, token] of [
    ["owner", ownerToken],
    ["other", otherToken],
  ] as const) {
    const [user] = await db
      .insert(schema.users)
      .values({
        name: username,
        email: `${username}@fitapp.invalid`,
        username,
        language: "en",
      })
      .returning({ id: schema.users.id });
    await db.insert(schema.apiTokens).values({
      name: "test",
      userId: user.id,
      tokenHash: createHash("sha256").update(token).digest("hex"),
    });
  }

  function request(token?: string, body?: unknown) {
    return new NextRequest("http://localhost:6254/api/v1/profile", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      method: body === undefined ? "GET" : "PUT",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  const defaults = {
    sex: "unspecified",
    birth_date: null,
    height_cm: null,
    activity_level: "moderate",
    timezone: "UTC",
    onboarding_completed_at: null,
  };
  assert.equal((await GET(request())).status, 401);
  assert.deepEqual(await (await GET(request(ownerToken))).json(), defaults);
  assert.equal((await db.select().from(schema.userProfiles)).length, 0);

  const input = {
    sex: "female",
    birth_date: "2000-02-29",
    height_cm: 80.5,
    activity_level: "active",
    timezone: "Asia/Kathmandu",
  };
  for (const patch of [
    { birth_date: "2001-02-29" },
    { birth_date: "9999-12-31" },
    { height_cm: 79.9 },
    { height_cm: 170.25 },
    { timezone: "+02:00" },
    { timezone: "Invalid/Zone" },
    { user_id: 2 },
  ]) {
    const response = await PUT(request(ownerToken, { ...input, ...patch }));
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, "INVALID_REQUEST");
  }

  const saved = await PUT(request(ownerToken, input));
  assert.equal(saved.status, 200);
  assert.equal(saved.headers.get("cache-control"), "private, no-store");
  const profile = await saved.json();
  assert.match(profile.onboarding_completed_at, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  assert.deepEqual(profile, { ...input, onboarding_completed_at: profile.onboarding_completed_at });
  assert.deepEqual(await (await GET(request(otherToken))).json(), defaults);

  const updatedInput = { ...input, birth_date: null, height_cm: 250 };
  const updated = await PUT(request(ownerToken, updatedInput));
  assert.equal(updated.status, 200);
  const expected = { ...updatedInput, onboarding_completed_at: profile.onboarding_completed_at };
  assert.deepEqual(await updated.json(), expected);
  assert.deepEqual(await (await GET(request(ownerToken))).json(), expected);
  assert.equal((await db.select().from(schema.userProfiles)).length, 1);
});
