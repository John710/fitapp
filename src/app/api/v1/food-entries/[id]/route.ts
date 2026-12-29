import { type NextRequest, NextResponse } from "next/server";
import { updateEntry } from "@/lib/server/food-diary/schemas";
import {
  removeFoodEntry,
  updateCatalogEntry,
  updateQuickEntry,
} from "@/lib/server/food-diary/store";
import { getUserLang, jsonError, parseIdParam, resolveUser } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };
const headers = { "Cache-Control": "private, no-store" };

async function entryId({ params }: Params) {
  const id = parseIdParam((await params).id);
  return id === null || id > 2_147_483_647 ? null : id;
}

export async function PATCH(request: NextRequest, params: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = await entryId(params);
  const data = updateEntry.safeParse(await request.json().catch(() => null));
  if (id === null || !data.success)
    return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const entry = data.data;
  const row =
    "source" in entry
      ? await updateCatalogEntry(userId, id, entry, entry.meal_slot, entry.logged_on)
      : await updateQuickEntry(userId, id, entry);
  if (!row) return jsonError("foodDiary.entryMissing", await getUserLang(userId), 404);
  return NextResponse.json(row, { headers });
}

export async function DELETE(request: NextRequest, params: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const id = await entryId(params);
  if (id === null) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  if (!(await removeFoodEntry(userId, id)))
    return jsonError("foodDiary.entryMissing", await getUserLang(userId), 404);
  return new NextResponse(null, { status: 204, headers });
}
