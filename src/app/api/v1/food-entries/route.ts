import { type NextRequest, NextResponse } from "next/server";
import { diffDays } from "@/lib/dates";
import { createEntry, diaryDate } from "@/lib/server/food-diary/schemas";
import {
  addCatalogEntry,
  addQuickEntry,
  getFoodDiaryDay,
  getFoodDiaryRange,
} from "@/lib/server/food-diary/store";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";
import { isForeignKeyViolation } from "@/lib/sql-errors";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const query = request.nextUrl.searchParams;
  if (query.has("from") || query.has("to")) {
    const from = diaryDate.safeParse(query.get("from"));
    const to = diaryDate.safeParse(query.get("to"));
    if (
      query.has("date") ||
      !from.success ||
      !to.success ||
      from.data > to.data ||
      diffDays(from.data, to.data) > 365
    ) {
      return jsonError("errors.invalid_date_range", await getUserLang(userId), 400);
    }
    return NextResponse.json(await getFoodDiaryRange(userId, from.data, to.data), { headers });
  }
  const date = diaryDate.optional().safeParse(query.get("date") ?? undefined);
  if (!date.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  return NextResponse.json(await getFoodDiaryDay(userId, date.data), { headers });
}

export async function POST(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const parsed = createEntry.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);

  const entry = parsed.data;
  const date = entry.logged_on ?? (await getTargetContext(userId)).today;
  try {
    const result =
      entry.source === "product" || entry.source === "recipe"
        ? await addCatalogEntry(userId, { ...entry, logged_on: date }, entry.request_id)
        : await addQuickEntry(
            userId,
            { ...entry, logged_on: date, quantity_g: entry.quantity_g ?? null },
            entry.request_id,
            entry.source,
          );
    if (result)
      return NextResponse.json(result.entry, { status: result.created ? 201 : 200, headers });
  } catch (error) {
    if (!isForeignKeyViolation(error)) throw error;
  }
  return jsonError("foodCatalog.portionUnavailable", await getUserLang(userId), 422);
}
