import { type NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { completeIntegration } from "@/lib/server/integrations";
import { providers } from "@/lib/server/provider-api";
import { resolveUser } from "@/lib/session";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const route = await params;
  const provider = providers.find((item) => item === route.provider);
  const { searchParams } = request.nextUrl;
  const target = new URL("/settings/integrations", env.BETTER_AUTH_URL ?? request.nextUrl.origin);
  const resolved = await resolveUser(request);
  let connected = false;
  if (provider && resolved.user && !resolved.user.viaApiToken) {
    connected = await completeIntegration(
      resolved.user.userId,
      provider,
      searchParams.get("state") ?? "",
      searchParams.get("code") ?? "",
      searchParams.get("scope") ?? undefined,
    ).catch(() => false);
  }
  target.searchParams.set("connection", connected ? "ok" : "failed");
  target.hash = "provider-connections";
  return NextResponse.redirect(target, {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
