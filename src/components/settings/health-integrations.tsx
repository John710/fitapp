"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ProfileSection } from "@/components/profile/profile-ui";
import { HomeAssistantSettings } from "@/components/settings/home-assistant-settings";
import { MiFitnessImport } from "@/components/settings/mi-fitness-import";
import { DayField, useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";

const fields = [
  "steps",
  "active_kcal",
  "total_kcal",
  "resting_hr",
  "stress_avg",
  "spo2_avg",
] as const;
type Metrics = Record<(typeof fields)[number], number | null> & { steps_source: string | null };

export function HealthIntegrations() {
  const t = useT();
  const [picked, setPicked] = useState("");
  const readings = useRef<HTMLDivElement>(null);
  const endpoint = "/api/v1/integrations/health/daily";
  const resource = useDayResource<{ date: string; metrics: Metrics | null }>(
    picked ? `${endpoint}?date=${picked}` : endpoint,
  );
  const date = picked || resource.data?.date;
  const metrics = resource.data?.metrics;
  const visible = metrics && fields.filter((field) => metrics[field] !== null);
  return (
    <>
      <HomeAssistantSettings
        onSync={(reveal) => {
          setPicked("");
          resource.reload();
          if (reveal) {
            readings.current?.scrollIntoView({ block: "start" });
            readings.current?.focus({ preventScroll: true });
          }
        }}
      />
      <MiFitnessImport onImported={resource.reload} />
      <div id="health-readings" ref={readings} tabIndex={-1} className="scroll-my-24">
        <ProfileSection title={t("healthImport.title")} hint={t("healthImport.hint")}>
          <div className="flex flex-wrap gap-2">
            <Link href="/settings#api-keys" className="btn btn-outline btn-sm">
              {t("healthImport.keys")}
            </Link>
          </div>
          <details className="rounded-box border border-base-300 p-3 text-sm">
            <summary className="cursor-pointer font-medium">{t("healthImport.guide")}</summary>
            <p className="mt-2">{t("healthImport.haHint")}</p>
            <code className="mt-2 block break-all">POST /api/v1/integrations/health</code>
          </details>
          {date && <DayField date={date} onChange={setPicked} />}
          {!resource.data || resource.failed || resource.data.date !== date ? (
            <WaitForData {...resource} />
          ) : visible?.length ? (
            <dl className="grid gap-3 sm:grid-cols-2">
              {visible.map((field) => (
                <div key={field} className="rounded-box bg-base-200 p-3">
                  <dt className="text-sm text-base-content/70">
                    {t(`healthImport.fields.${field}`)}
                  </dt>
                  <dd className="text-lg font-semibold">
                    {t("healthImport.value", { value: metrics?.[field] ?? 0 })}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-base-content/65">{t("healthImport.empty")}</p>
          )}
        </ProfileSection>
      </div>
    </>
  );
}
