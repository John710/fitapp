"use client";

import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useDayResource, WaitForData } from "@/components/wellbeing/day-data";
import { useT } from "@/i18n/client";

type Provider = {
  provider: "strava" | "withings";
  configured: boolean;
  connected: boolean;
  last_sync_at: string | null;
  last_error: string | null;
};

export function ProviderSettings({ result }: { result?: string }) {
  const t = useT();
  const confirm = useConfirm();
  const task = useProfileTask();
  const resource = useDayResource<Provider[]>("/api/v1/integrations");
  return (
    <ProfileSection title={t("providers.title")}>
      {!resource.data || resource.failed ? (
        <WaitForData {...resource} />
      ) : (
        <ul className="divide-y divide-base-300">
          {resource.data.map((row) => {
            const label = row.provider === "strava" ? "Strava" : "Withings";
            const path = `/api/v1/integrations/${row.provider}`;
            return (
              <li
                className="flex flex-wrap items-center justify-between gap-2 py-2"
                key={row.provider}
              >
                <div>
                  <p className="font-medium">{label}</p>
                  <p className="text-sm text-base-content/65">
                    {t(
                      !row.configured
                        ? "providers.unavailable"
                        : row.connected
                          ? "providers.connected"
                          : "providers.notConnected",
                    )}
                  </p>
                  {row.last_error && (
                    <p className="text-error text-sm">{t("providers.syncFailed")}</p>
                  )}
                  {row.last_sync_at && (
                    <time className="text-sm text-base-content/65">{row.last_sync_at}</time>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {row.configured && !row.connected && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          const state = await profileMutation<{ url: string }>(
                            `${path}/connect`,
                            "POST",
                          );
                          window.location.assign(state.url);
                        })
                      }
                    >
                      {t("providers.connect")}
                    </button>
                  )}
                  {row.connected && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={task.pending || !row.configured}
                      onClick={() =>
                        void task.run(async () => {
                          try {
                            await profileMutation(`${path}/sync`, "POST");
                          } finally {
                            resource.reload();
                          }
                        }, t("suiteProfile.saved"))
                      }
                    >
                      {t("providers.sync")}
                    </button>
                  )}
                  {row.connected && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm text-error"
                      disabled={task.pending}
                      onClick={async () => {
                        if (
                          await confirm({
                            description: t("providers.confirm", { name: label }),
                            danger: true,
                          })
                        ) {
                          void task.run(async () => {
                            await profileMutation(path, "DELETE");
                            resource.reload();
                          });
                        }
                      }}
                    >
                      {t("providers.disconnect")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {result === "failed" && (
        <p role="alert" className="text-error text-sm">
          {t("providers.connectFailed")}
        </p>
      )}
      {result === "ok" && (
        <p role="status" className="text-success text-sm">
          {t("providers.connected")}
        </p>
      )}
      <ProfileFeedback {...task} reveal />
    </ProfileSection>
  );
}
