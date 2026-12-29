"use client";

import { useEffect, useState } from "react";
import { profileRequest } from "@/components/profile/profile-ui";
import { useT } from "@/i18n/client";
import { isDiaryDate } from "@/lib/food-diary";

export function useDayResource<T>(path: string | null, version = 0) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: callers invalidate the resource after mutations.
  useEffect(() => {
    if (!path) return;
    const request = new AbortController();
    void profileRequest<T>(path, { signal: request.signal })
      .then((result) => {
        if (!request.signal.aborted) {
          setData(result);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    return () => request.abort();
  }, [path, revision, version]);
  return { data, failed, reload: () => retry((value) => value + 1) };
}

export function DayField({ date, onChange }: { date: string; onChange: (day: string) => void }) {
  const t = useT();
  return (
    <label className="flex flex-col gap-1 self-start text-sm">
      {t("foodDiary.date")}
      <input
        type="date"
        className="input"
        value={date}
        min="1000-01-01"
        max="9999-12-31"
        onChange={(event) => {
          if (isDiaryDate(event.target.value)) onChange(event.target.value);
        }}
      />
    </label>
  );
}

export function WaitForData({ failed, reload }: { failed: boolean; reload: () => void }) {
  const t = useT();
  return failed ? (
    <div className="flex items-center gap-3">
      <span role="alert" className="text-error text-sm">
        {t("suiteProfile.error")}
      </span>
      <button type="button" className="btn btn-outline btn-sm" onClick={reload}>
        {t("suiteProfile.retry")}
      </button>
    </div>
  ) : (
    <div role="status" aria-label={t("suiteProfile.loading")} className="skeleton h-12 w-full" />
  );
}
