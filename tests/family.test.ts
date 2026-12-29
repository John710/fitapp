import assert from "node:assert/strict";
import { it } from "node:test";
import { migrateTestDb } from "./helpers.ts";

it("requires membership and consent for family aggregates and does not expose diary records", async () => {
  await migrateTestDb();
  const { schema } = await import("../src/db/index.ts");
  const { insertReturning } = await import("../src/db/helpers.ts");
  const {
    createFamilyGroup,
    getFamilyGroup,
    inviteFamilyMember,
    acceptFamilyInvite,
    setFamilyShares,
    familyProgress,
    removeFamilyMember,
  } = await import("../src/lib/server/family.ts");
  const { addQuickEntry } = await import("../src/lib/server/food-diary/store.ts");
  const owner = await insertReturning(
    schema.users,
    { name: "Owner", username: "owner", email: "owner@fitapp.invalid" },
    schema.users.id,
  );
  const partner = await insertReturning(
    schema.users,
    { name: "Partner", username: "partner", email: "partner@fitapp.invalid" },
    schema.users.id,
  );
  const outside = await insertReturning(
    schema.users,
    { name: "Outside", username: "outside", email: "outside@fitapp.invalid" },
    schema.users.id,
  );
  const group = await createFamilyGroup(owner.id, "Family");
  assert.equal(await getFamilyGroup(outside.id, group.id), null);
  const invite = await inviteFamilyMember(owner.id, group.id);
  assert.ok(invite);
  assert.deepEqual(await acceptFamilyInvite(partner.id, invite.code), { id: group.id });
  assert.equal(await acceptFamilyInvite(outside.id, invite.code), null);
  await addQuickEntry(partner.id, {
    logged_on: "2026-03-08",
    meal_slot: "breakfast",
    name: "private meal",
    quantity_g: null,
    kcal: 111,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
  });
  const shares = {
    weight: false,
    workouts: false,
    nutrition: false,
    water: false,
    steps: false,
    habits: false,
  };
  assert.equal(await setFamilyShares(outside.id, group.id, shares), null);
  async function progress() {
    return familyProgress(owner.id, group.id, "2026-03-08", "2026-03-09");
  }
  assert.equal((await progress())?.members.find((row) => row.id === partner.id)?.log_days, null);
  await setFamilyShares(partner.id, group.id, { ...shares, nutrition: true });
  const allowed = await progress();
  assert.equal(allowed?.members.find((row) => row.id === partner.id)?.log_days, 1);
  assert.doesNotMatch(JSON.stringify(allowed), /private meal|kcal|111|note|photo/);
  await setFamilyShares(partner.id, group.id, shares);
  assert.equal((await progress())?.members.find((row) => row.id === partner.id)?.log_days, null);
  assert.equal(await removeFamilyMember(owner.id, group.id, partner.id), true);
  assert.equal(await getFamilyGroup(partner.id, group.id), null);
});
