"use client";

import { useDayResource } from "@/components/wellbeing/day-data";
import { useI18n } from "@/i18n/client";
import { parseTimestamp } from "@/lib/dates";

export function HealthSyncStatus() {
  const { locale, t } = useI18n();
  const { data } = useDayResource<{
    sensors: object | null;
    lastSyncAt: string | null;
    lastError: string | null;
  }>("/api/v1/integrations/home-assistant");
  if (!data?.sensors) return null;
  return (
    <div className="flex flex-col gap-1 rounded-box border border-base-300 bg-base-100 px-3 py-2">
      <p className="font-medium">Home Assistant</p>
      {data.lastSyncAt && (
        <p className="text-sm text-base-content/65">
          {t("homeAssistant.lastSync", {
            date: new Intl.DateTimeFormat(locale, {
              dateStyle: "short",
              timeStyle: "short",
              timeZone: "UTC",
            }).format(parseTimestamp(data.lastSyncAt)),
          })}
        </p>
      )}
      {data.lastError && (
        <p className="text-sm text-base-content/70">{t(`homeAssistant.${data.lastError}`)}</p>
      )}
    </div>
  );
}
