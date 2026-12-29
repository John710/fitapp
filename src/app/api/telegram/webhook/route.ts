import { acceptsTelegramWebhook, handleTelegramUpdate } from "@/lib/server/telegram";

export async function POST(request: Request) {
  if (!acceptsTelegramWebhook(request.headers.get("x-telegram-bot-api-secret-token"))) {
    return Response.json({ error: "FORBIDDEN", message: "Forbidden" }, { status: 403 });
  }
  if (Number(request.headers.get("content-length")) > 16_384) return Response.json({ ok: true });
  const body = await request.json().catch(() => null);
  await handleTelegramUpdate(body);
  return Response.json({ ok: true });
}
