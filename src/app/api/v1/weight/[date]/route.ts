import { type NextRequest, NextResponse } from "next/server";
import { foodJson, privateFoodHeaders } from "@/lib/server/food-catalog/http";
import { diaryDate } from "@/lib/server/food-diary/schemas";
import { getTargetContext } from "@/lib/server/nutrition-targets/store";
import { weightError, weightInput } from "@/lib/server/weight/http";
import { removeWeight, saveWeight } from "@/lib/server/weight/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

type Params = { params: Promise<{ date: string }> };

export async function PUT(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const date = diaryDate.safeParse((await params).date);
  const input = weightInput.safeParse(await request.json().catch(() => null));
  if (!date.success || !input.success)
    return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today } = await getTargetContext(userId);
  if (date.data > today) return jsonError("weightLog.futureWeight", await getUserLang(userId), 422);
  try {
    return foodJson(
      await saveWeight(
        userId,
        {
          weight_kg: input.data.weight_kg,
          measured_on: date.data,
          note:
            input.data.preserve_note && input.data.note === undefined
              ? undefined
              : (input.data.note ?? null),
        },
        today,
      ),
    );
  } catch (error) {
    return weightError(userId, error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const date = diaryDate.safeParse((await params).date);
  if (!date.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  const { today } = await getTargetContext(userId);
  try {
    await removeWeight(userId, date.data, today);
    return new NextResponse(null, { status: 204, headers: privateFoodHeaders });
  } catch (error) {
    return weightError(userId, error);
  }
}
