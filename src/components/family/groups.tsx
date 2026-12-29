"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";

export function FamilyGroups() {
  const t = useT();
  const router = useRouter();
  const task = useProfileTask();
  const resource =
    useDayResource<Array<{ id: number; name: string; role: string }>>("/api/v1/family/groups");

  function submit(event: FormEvent<HTMLFormElement>, joining: boolean) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void task.run(async () => {
      const code = String(form.get("code") ?? "").trim();
      const group = await profileMutation<{ id: number }>(
        joining
          ? `/api/v1/family/invites/${encodeURIComponent(code)}/accept`
          : "/api/v1/family/groups",
        "POST",
        joining ? undefined : { name: form.get("name") },
      );
      router.push(`/family/${group.id}`);
    });
  }

  return (
    <>
      <ProfileSection title={t("family.title")} hint={t("family.privacy")}>
        {!resource.data || resource.failed ? (
          <WaitForData {...resource} />
        ) : resource.data.length ? (
          <ul className="divide-y divide-base-300">
            {resource.data.map((group) => (
              <li className="py-2" key={group.id}>
                <Link href={`/family/${group.id}`} className="link link-hover font-medium">
                  {group.name}
                </Link>
                <span className="ms-2 text-sm text-base-content/65">
                  {t(`family.roles.${group.role}`)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-base-content/65">{t("family.empty")}</p>
        )}
        <ProfileFeedback {...task} />
      </ProfileSection>
      <div className="grid gap-4 sm:grid-cols-2">
        <ProfileSection title={t("family.create")}>
          <form className="flex flex-col gap-3" onSubmit={(event) => submit(event, false)}>
            <label className="flex flex-col gap-1 text-sm">
              {t("wellbeing.name")}
              <input name="name" className="input w-full" required maxLength={120} />
            </label>
            <button type="submit" className="btn btn-primary self-start" disabled={task.pending}>
              {t("family.create")}
            </button>
          </form>
        </ProfileSection>
        <ProfileSection title={t("family.join")}>
          <form className="flex flex-col gap-3" onSubmit={(event) => submit(event, true)}>
            <label className="flex flex-col gap-1 text-sm">
              {t("family.code")}
              <input
                name="code"
                className="input w-full"
                autoCapitalize="none"
                spellCheck={false}
                required
                pattern="[A-Za-z0-9_\-]{32}"
              />
            </label>
            <button type="submit" className="btn btn-outline self-start" disabled={task.pending}>
              {t("family.join")}
            </button>
          </form>
        </ProfileSection>
      </div>
    </>
  );
}
