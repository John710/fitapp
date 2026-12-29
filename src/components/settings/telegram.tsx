"use client";

import { useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";

export function TelegramSettings() {
  const t = useT();
  const task = useProfileTask();
  const confirm = useConfirm();
  const [url, setUrl] = useState("");
  const resource = useDayResource<{
    configured: boolean;
    link: { username: string | null } | null;
  }>("/api/v1/telegram/link");

  return (
    <ProfileSection title="Telegram">
      {!resource.data || resource.failed ? (
        <WaitForData {...resource} />
      ) : !resource.data.configured ? (
        <p className="text-sm text-base-content/65">{t("telegram.unavailable")}</p>
      ) : resource.data.link ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">
            {resource.data.link.username ? `@${resource.data.link.username}` : t("telegram.linked")}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                await profileMutation("/api/v1/telegram/test", "POST");
              }, t("suiteProfile.saved"))
            }
          >
            {t("telegram.test")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm text-error"
            disabled={task.pending}
            onClick={async () => {
              if (await confirm({ description: t("telegram.unlinkConfirm"), danger: true })) {
                void task.run(async () => {
                  await profileMutation("/api/v1/telegram/link", "DELETE");
                  setUrl("");
                  resource.reload();
                });
              }
            }}
          >
            {t("telegram.unlink")}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                const link = await profileMutation<{ url: string }>(
                  "/api/v1/telegram/link-code",
                  "POST",
                );
                setUrl(link.url);
              })
            }
          >
            {t("telegram.link")}
          </button>
          {url && (
            <>
              <a className="btn btn-primary btn-sm" href={url} target="_blank" rel="noreferrer">
                {t("telegram.open")}
              </a>
              <button type="button" className="btn btn-outline btn-sm" onClick={resource.reload}>
                {t("telegram.refresh")}
              </button>
            </>
          )}
        </div>
      )}
      <ProfileFeedback {...task} reveal />
    </ProfileSection>
  );
}
