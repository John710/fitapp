"use client";

import { useI18n } from "@/i18n/client";
import { parseTimestamp } from "@/lib/dates";

const knownSources = [
  "manual",
  "home_assistant",
  "health",
  "apple_health",
  "health_connect",
  "mi_fitness",
  "xiaomi",
  "gadgetbridge",
  "shortcut",
] as const;

export function RecordSource({
  source,
  updatedAt,
  timezone,
}: {
  source?: string | null;
  updatedAt?: string | null;
  timezone?: string;
}) {
  const { locale, t } = useI18n();
  const kind = knownSources.find((item) => item === source) ?? "other";
  return (
    <span className="text-xs text-base-content/65">
      {source && t("experience.source", { source: t(`experience.sources.${kind}`) })}
      {source && updatedAt && " · "}
      {updatedAt &&
        t("experience.updatedAt", {
          time: new Intl.DateTimeFormat(locale, {
            dateStyle: "short",
            timeStyle: "short",
            timeZone: timezone,
          }).format(parseTimestamp(updatedAt)),
        })}
    </span>
  );
}
