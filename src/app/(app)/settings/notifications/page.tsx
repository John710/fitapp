import { getTranslations } from "next-intl/server";
import { ReminderSettings } from "@/components/settings/reminders";
import { SettingsSubpage } from "@/components/settings/settings-subpage";
import { TelegramSettings } from "@/components/settings/telegram";

export default async function Page() {
  const t = await getTranslations();
  return (
    <SettingsSubpage title={t("reminders.title")} backLabel={t("nav.settings")}>
      <ReminderSettings />
      <TelegramSettings />
    </SettingsSubpage>
  );
}
