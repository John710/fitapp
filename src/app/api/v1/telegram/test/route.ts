import { t } from "@/lib/i18n-server";
import { foodJson } from "@/lib/server/food-catalog/http";
import { sendTelegramReminder } from "@/lib/server/telegram";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";
import { getUserLang } from "@/lib/session";

export const POST = wellbeingRoute(async ({ userId, error }) => {
  const sent = await sendTelegramReminder(
    userId,
    t("telegram.testMessage", {}, await getUserLang(userId)),
  );
  return sent ? foodJson({ ok: true }) : error("telegram.unavailable", 409);
});
