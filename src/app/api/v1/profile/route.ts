import { type NextRequest, NextResponse } from "next/server";
import { healthProfileInput } from "@/lib/server/health-profile/schemas";
import { getHealthProfile, saveHealthProfile } from "@/lib/server/health-profile/store";
import { getUserLang, jsonError, resolveUser } from "@/lib/session";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  return NextResponse.json(await getHealthProfile(resolved.user.userId), {
    headers: privateHeaders,
  });
}

export async function PUT(request: NextRequest) {
  const resolved = await resolveUser(request);
  if (!resolved.user) return resolved.response;
  const { userId } = resolved.user;
  const parsed = healthProfileInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("errors.invalid_request", await getUserLang(userId), 400);
  return NextResponse.json(await saveHealthProfile(userId, parsed.data), {
    headers: privateHeaders,
  });
}
