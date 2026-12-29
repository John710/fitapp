import assert from "node:assert/strict";
import { it } from "node:test";
import { summarizeMuscleWeek } from "../src/lib/strength-muscles.ts";
import { migrateTestDb } from "./helpers.ts";

it("keeps plan cycles, scheduled workouts and recalculated records consistent", async () => {
  await migrateTestDb();
  const { schema } = await import("../src/db/index.ts");
  const { insertReturning } = await import("../src/db/helpers.ts");
  const { listExercises, saveExercise } = await import("../src/lib/server/strength/catalogue.ts");
  const { copyTemplate, getPlan, listTemplates } = await import(
    "../src/lib/server/strength/plans.ts"
  );
  const { editSchedule, getCalendar, getSchedule, removeCycle, startCycle } = await import(
    "../src/lib/server/strength/calendar.ts"
  );
  const { getWorkout, listPersonalRecords, removeWorkout, saveWorkout } = await import(
    "../src/lib/server/strength/workouts.ts"
  );
  const owner = await insertReturning(
    schema.users,
    { name: "Coach", username: "coach", email: "coach@fitapp.invalid" },
    schema.users.id,
  );
  const other = await insertReturning(
    schema.users,
    { name: "Other", username: "other", email: "other@fitapp.invalid" },
    schema.users.id,
  );
  const catalogue = await listExercises(owner.id, "ru");
  assert.equal(catalogue.length, 120);
  const bench = catalogue.find(({ slug }) => slug === "barbell-bench-press");
  assert.ok(bench);
  assert.match(bench.instructions ?? "", /кисти над локтями/);
  assert.ok(bench.secondary_muscles.includes("triceps"));
  assert.ok(bench.equipment_details.includes("bench"));
  const [byAlias] = await listExercises(owner.id, "ru", {
    q: "BB Bench Press",
    group: "triceps",
    equipment: "barbell",
  });
  assert.equal(byAlias?.id, bench.id);
  const own = await saveExercise(owner.id, "en", {
    name: "Custom press",
    muscle_group: "chest",
    equipment: "machine",
  });
  assert.ok(own);
  assert.equal((await listExercises(other.id, "en", { q: "Custom press" })).length, 0);
  const [template] = await listTemplates("en");
  const plan = await copyTemplate(owner.id, template.key, "en");
  assert.ok(plan);
  assert.equal(await getPlan(other.id, plan.id), null);
  const cycleInput = { plan_id: plan.id, name: "April cycle", start_date: "2026-04-08", weeks: 4 };
  const cycle = await startCycle(owner.id, cycleInput);
  assert.ok(cycle);
  assert.equal(cycle.start_date, "2026-04-06");
  assert.equal(cycle.schedule.length, plan.days.length * 4);
  await assert.rejects(() => startCycle(owner.id, cycleInput), /strength.activeCycle/);
  const schedule = cycle.schedule[0];
  assert.equal(await editSchedule(other.id, schedule.id, { status: "skipped" }), null);
  const moved = await editSchedule(owner.id, schedule.id, { scheduled_on: "2026-04-07" });
  assert.equal(moved?.original_on, schedule.scheduled_on);
  const detail = await getSchedule(owner.id, schedule.id, "2026-04-07");
  assert.ok(detail?.exercises.length);
  const exercise = detail.exercises[0];
  const set = { reps: exercise.target_reps_max, weight_kg: 50 };
  const workoutInput = {
    scheduled_workout_id: schedule.id,
    name: detail.name,
    performed_on: "2026-04-07",
    exercises: [
      {
        exercise_id: exercise.exercise_id,
        sets: Array.from({ length: exercise.target_sets }, () => set),
      },
    ],
  };
  const workout = await saveWorkout(owner.id, workoutInput);
  assert.ok(workout);
  assert.equal(
    (await getCalendar(owner.id, "2026-04-06", "2026-04-07", "2026-04-07")).sessions.length,
    1,
  );
  assert.equal((await getSchedule(owner.id, schedule.id, "2026-04-07"))?.status, "completed");
  assert.equal(await getWorkout(other.id, workout.id), null);
  await assert.rejects(() => removeCycle(owner.id, cycle.id), /strength.cycleHasSessions/);
  await assert.rejects(() => saveWorkout(owner.id, workoutInput), /strength.sessionAlreadySaved/);
  assert.equal((await listPersonalRecords(owner.id, exercise.exercise_id)).length, 3);
  assert.equal((await listPersonalRecords(other.id, exercise.exercise_id)).length, 0);
  const edited = await saveWorkout(
    owner.id,
    {
      ...workoutInput,
      exercises: [{ exercise_id: exercise.exercise_id, sets: [{ reps: 6, weight_kg: 45 }] }],
    },
    workout.id,
  );
  assert.equal(edited?.exercises[0].sets[0].weight_kg, 45);
  assert.equal(
    (await listPersonalRecords(owner.id, exercise.exercise_id)).find(
      ({ kind }) => kind === "max_weight",
    )?.value,
    45,
  );
  assert.equal(await removeWorkout(owner.id, workout.id), true);
  assert.equal((await listPersonalRecords(owner.id, exercise.exercise_id)).length, 0);
  assert.equal((await getSchedule(owner.id, schedule.id, "2026-04-07"))?.status, "planned");
  assert.equal(await removeCycle(owner.id, cycle.id), true);
});

it("counts recorded sets by muscle and workout without including other owners or weeks", async () => {
  await migrateTestDb();
  const { schema } = await import("../src/db/index.ts");
  const { insertReturning } = await import("../src/db/helpers.ts");
  const { listExercises, saveExercise } = await import("../src/lib/server/strength/catalogue.ts");
  const { getWorkoutMuscleWeek } = await import("../src/lib/server/strength/muscles.ts");
  const { saveWorkout } = await import("../src/lib/server/strength/workouts.ts");
  const owner = await insertReturning(
    schema.users,
    { name: "Muscle map", username: "musclemap", email: "musclemap@fitapp.invalid" },
    schema.users.id,
  );
  const other = await insertReturning(
    schema.users,
    { name: "Another athlete", username: "mapother", email: "mapother@fitapp.invalid" },
    schema.users.id,
  );
  const [bench] = await listExercises(owner.id, "en", {
    q: "BB bench press",
    equipment: "barbell",
  });
  assert.ok(bench);
  const custom = await saveExercise(owner.id, "en", {
    name: "Map test custom",
    muscle_group: "triceps",
    secondary_muscles: ["triceps", "chest", "chest"],
    equipment: "bodyweight",
  });
  assert.ok(custom);
  const set = { reps: 8, weight_kg: null };
  await saveWorkout(owner.id, {
    name: "First session",
    performed_on: "2026-04-06",
    exercises: [
      { exercise_id: bench.id, sets: [set, set] },
      { exercise_id: bench.id, sets: [set] },
      { exercise_id: custom.id, sets: [set] },
    ],
  });
  await saveExercise(owner.id, "en", { is_archived: true }, custom.id);
  await saveWorkout(owner.id, {
    name: "Last day of the week",
    performed_on: "2026-04-12",
    exercises: [{ exercise_id: bench.id, sets: [set] }],
  });
  await saveWorkout(owner.id, {
    name: "Next Monday",
    performed_on: "2026-04-13",
    exercises: [{ exercise_id: bench.id, sets: [set] }],
  });
  await saveWorkout(other.id, {
    name: "Private session",
    performed_on: "2026-04-07",
    exercises: [{ exercise_id: bench.id, sets: [set] }],
  });

  const { sessions } = await getWorkoutMuscleWeek(owner.id, "ru", "2026-04-06", "2026-04-12");
  assert.deepEqual(
    sessions.map(({ name }) => name),
    ["Last day of the week", "First session"],
  );
  const week = summarizeMuscleWeek(sessions);
  const chest = week.get("chest");
  assert.equal(chest?.primary, 4);
  assert.equal(chest?.secondary, 1);
  assert.deepEqual(chest?.exercises.get(bench.id), {
    id: bench.id,
    name: "Жим штанги лёжа",
    primary: 4,
    secondary: 0,
  });
  assert.equal(week.get("triceps")?.primary, 1);
  assert.equal(week.get("triceps")?.secondary, 4);
  assert.equal(summarizeMuscleWeek(sessions.slice(0, 1)).get("chest")?.primary, 1);
  assert.equal(week.get("calves")?.exercises.size, 0);
});
