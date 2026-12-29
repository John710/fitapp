import { getTranslations } from "next-intl/server";
import { HealthProfile } from "@/components/settings/health-profile";
import { SettingsSubpage } from "@/components/settings/settings-subpage";

export default async function Page() {
  const t = await getTranslations();
  return (
    <SettingsSubpage
      title={t("settings.profile_link")}
      backHref="/health-overview"
      backLabel={t("experience.health")}
    >
      <HealthProfile />
    </SettingsSubpage>
  );
}
