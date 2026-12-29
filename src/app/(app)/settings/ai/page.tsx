import { getTranslations } from "next-intl/server";
import { AiSettings } from "@/components/settings/ai";
import { SettingsSubpage } from "@/components/settings/settings-subpage";

export default async function Page() {
  const t = await getTranslations();
  return (
    <SettingsSubpage title={t("ai.title")} backLabel={t("nav.settings")}>
      <AiSettings />
    </SettingsSubpage>
  );
}
