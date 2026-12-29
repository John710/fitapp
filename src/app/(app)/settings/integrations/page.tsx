import { getTranslations } from "next-intl/server";
import { HealthIntegrations } from "@/components/settings/health-integrations";
import { ProviderSettings } from "@/components/settings/providers";
import { SettingsSubpage } from "@/components/settings/settings-subpage";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ connection?: string }>;
}) {
  const t = await getTranslations();
  const { connection } = await searchParams;
  const providers = (
    <div id="provider-connections" tabIndex={-1} className="scroll-my-24">
      <ProviderSettings result={connection} />
    </div>
  );
  const returnedFromProvider = connection === "ok" || connection === "failed";
  return (
    <SettingsSubpage title={t("healthImport.settings")} backLabel={t("nav.settings")}>
      {returnedFromProvider && providers}
      <HealthIntegrations />
      {!returnedFromProvider && providers}
    </SettingsSubpage>
  );
}
