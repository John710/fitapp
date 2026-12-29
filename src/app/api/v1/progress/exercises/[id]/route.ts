import { foodJson } from "@/lib/server/food-catalog/http";
import { getExercise } from "@/lib/server/strength/catalogue";
import { strengthRoute } from "@/lib/server/strength/http";
import { getExerciseHistory, listPersonalRecords } from "@/lib/server/strength/workouts";
import { type IdRoute, routeId } from "@/lib/server/wellbeing/http";
export const GET = strengthRoute<IdRoute>(async ({ userId, locale, error }, _, { params }) => {
  const id = routeId((await params).id);
  if (id === null) return error("errors.invalid_request", 400);
  const exercise = await getExercise(userId, id, locale);
  if (!exercise) return error("strength.notFound", 404);
  const [history, records] = await Promise.all([
    getExerciseHistory(userId, id, { limit: 200 }),
    listPersonalRecords(userId, id),
  ]);
  return foodJson({ exercise, history, records });
});
