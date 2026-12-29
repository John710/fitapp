"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  profileRequest,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useT } from "@/i18n/client";
import { dateInTimeZone } from "@/lib/dates";
import {
  earliestBirthDate,
  type HealthProfileData,
  profileActivityLevels,
  profileSexes,
} from "@/lib/health-profile";

const profilePath = "/api/v1/profile";

export function HealthProfile({ prompt = false }: { prompt?: boolean }) {
  const t = useT();
  const [profile, setProfile] = useState<HealthProfileData | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the retry counter starts a fresh request.
  useEffect(() => {
    const controller = new AbortController();
    void profileRequest<HealthProfileData>(profilePath, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setProfile(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [revision]);

  const title = t("settings.profile_link");
  if (prompt) {
    if (!profile || profile.onboarding_completed_at) return null;
    return (
      <ProfileSection title={title} hint={t("healthProfile.intro")}>
        <Link href="/settings/profile" className="btn btn-primary self-start">
          {t("healthProfile.open")}
        </Link>
      </ProfileSection>
    );
  }

  return (
    <ProfileSection title={title} hint={t("healthProfile.timezoneHint")}>
      {profile ? (
        <HealthProfileForm initial={profile} />
      ) : failed ? (
        <div className="flex items-center justify-between gap-3">
          <p role="alert" className="text-error text-sm">
            {t("suiteProfile.error")}
          </p>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setFailed(false);
              retry((value) => value + 1);
            }}
          >
            {t("suiteProfile.retry")}
          </button>
        </div>
      ) : (
        <div
          role="status"
          aria-label={t("suiteProfile.loading")}
          className="skeleton h-32 w-full"
        />
      )}
    </ProfileSection>
  );
}

function HealthProfileForm({ initial }: { initial: HealthProfileData }) {
  const t = useT();
  const task = useProfileTask();
  const [completed, setCompleted] = useState(Boolean(initial.onboarding_completed_at));
  const [timezone, setTimezone] = useState(() =>
    initial.onboarding_completed_at
      ? initial.timezone
      : Intl.DateTimeFormat().resolvedOptions().timeZone || initial.timezone,
  );

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const height = fields.get("height_cm");
    void task.run(async () => {
      await profileMutation<HealthProfileData>(profilePath, "PUT", {
        sex: fields.get("sex"),
        birth_date: fields.get("birth_date") || null,
        height_cm: height ? Number(height) : null,
        activity_level: fields.get("activity_level"),
        timezone,
      });
      setCompleted(true);
    }, t("suiteProfile.saved"));
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <fieldset disabled={task.pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
          <span className="font-medium">{t("healthProfile.timezone")}</span>
          <input
            name="timezone"
            className="input w-full"
            list="health-profile-timezones"
            autoComplete="off"
            spellCheck={false}
            maxLength={64}
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
            required
          />
          <datalist id="health-profile-timezones">
            {["UTC", ...Intl.supportedValuesOf("timeZone")].map((zone) => (
              <option value={zone} key={zone} />
            ))}
          </datalist>
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("healthProfile.sex")}</span>
          <select name="sex" className="select w-full" defaultValue={initial.sex}>
            {profileSexes.map((sex) => (
              <option key={sex} value={sex}>
                {t(`healthProfile.sexes.${sex}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("healthProfile.activity")}</span>
          <select
            name="activity_level"
            className="select w-full"
            defaultValue={initial.activity_level}
          >
            {profileActivityLevels.map((level) => (
              <option key={level} value={level}>
                {t(`healthProfile.activities.${level}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("healthProfile.birthDate")}</span>
          <input
            name="birth_date"
            type="date"
            className="input w-full"
            min={earliestBirthDate}
            max={dateInTimeZone(timezone)}
            defaultValue={initial.birth_date ?? ""}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{t("healthProfile.height")}</span>
          <input
            name="height_cm"
            type="number"
            className="input w-full"
            min={80}
            max={250}
            step={0.1}
            defaultValue={initial.height_cm ?? ""}
          />
        </label>
      </fieldset>
      <button type="submit" className="btn btn-primary self-start" disabled={task.pending}>
        {t("suiteProfile.save")}
      </button>
      <ProfileFeedback {...task} reveal />
      {completed && (
        <Link href="/settings/targets" className="link self-start text-sm">
          {t("settings.targets_link")}
        </Link>
      )}
    </form>
  );
}
