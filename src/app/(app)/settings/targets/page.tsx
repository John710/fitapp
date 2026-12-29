import { getTranslations } from "next-intl/server";
import { NutritionTargetsSettings } from "@/components/settings/nutrition-targets";
import { SettingsSubpage } from "@/components/settings/settings-subpage";

export default async function Page() {
  const t = await getTranslations();
  return (
    <SettingsSubpage
      title={t("settings.targets_link")}
      backHref="/diary"
      backLabel={t("experience.food")}
    >
      <NutritionTargetsSettings />
    </SettingsSubpage>
  );
}
