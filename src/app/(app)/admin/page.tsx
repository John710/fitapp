"use client";

import { useEffect, useState } from "react";
import {
  ProfileFeedback,
  ProfileSection,
  profileMutation,
  profileRequest,
  useProfileTask,
} from "@/components/profile/profile-ui";
import { useAuth } from "@/components/providers/auth-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useT } from "@/i18n/client";
import { ACCOUNT_EMAIL_MAX } from "@/lib/account-login";
import { copyText } from "@/lib/clipboard";
import { parseTimestamp } from "@/lib/dates";

interface Account {
  id: number;
  login: string;
  role: "admin" | "user";
}
interface Invite {
  id: number;
  code: string;
  email: string | null;
  role: Account["role"];
  expires_at: string | null;
  used_at: string | null;
}

export default function Administration() {
  const { user } = useAuth();
  const t = useT();
  if (user?.role !== "admin") return <p role="alert">{t("errors.not_allowed")}</p>;
  return <AdminPanel ownerId={user.id} />;
}

function AdminPanel({ ownerId }: { ownerId: number }) {
  const t = useT();
  const task = useProfileTask();
  const confirm = useConfirm();
  const [users, setUsers] = useState<Account[] | null>(null);
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the counter invalidates the user and invite lists.
  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      profileRequest<Account[]>("/api/v1/admin/users", { signal: controller.signal }),
      profileRequest<Invite[]>("/api/v1/invites", { signal: controller.signal }),
    ])
      .then(([accounts, links]) => {
        if (!controller.signal.aborted) {
          setUsers(accounts);
          setInvites(links);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [revision]);
  function refresh() {
    retry((value) => value + 1);
  }
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="font-semibold font-serif text-2xl">{t("fitAdmin.title")}</h1>
      {failed && (
        <button type="button" className="btn btn-outline self-start" onClick={refresh}>
          {t("suiteProfile.retry")}
        </button>
      )}
      <ProfileFeedback {...task} />
      <ProfileSection title={t("fitAdmin.invites")}>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const element = event.currentTarget;
            const form = new FormData(element);
            void task.run(async () => {
              await profileMutation("/api/v1/invites", "POST", {
                email: form.get("email"),
                role: form.get("role"),
                expires_in_days: Number(form.get("days")),
              });
              element.reset();
              refresh();
            });
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            {t("suiteAuth.email")}
            <input
              name="email"
              type="email"
              className="input"
              maxLength={ACCOUNT_EMAIL_MAX}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("fitAdmin.role")}
            <select name="role" className="select">
              <option value="user">{t("fitAdmin.user")}</option>
              <option value="admin">{t("fitAdmin.admin")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("fitAdmin.expires")}
            <input
              name="days"
              type="number"
              className="input w-32"
              required
              min={1}
              max={3650}
              defaultValue={7}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={task.pending}>
            {t("fitAdmin.newInvite")}
          </button>
        </form>
        <ul className="divide-y divide-base-300">
          {invites?.map((link) => {
            const expired =
              link.expires_at && parseTimestamp(link.expires_at).getTime() <= Date.now();
            return (
              <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {link.email && <span className="block break-all">{link.email}</span>}
                  {t(`fitAdmin.${link.role}`)} ·{" "}
                  {link.used_at
                    ? t("fitAdmin.used")
                    : expired
                      ? t("fitAdmin.expired")
                      : (link.expires_at?.slice(0, 10) ?? t("fitAdmin.noExpiry"))}
                </span>
                <div className="flex gap-2">
                  {!link.used_at && !expired && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        const url = new URL("/invite", window.location.origin);
                        url.searchParams.set("code", link.code);
                        void task.run(() => copyText(url.href), t("suiteProfile.copied"));
                      }}
                    >
                      {t("fitAdmin.copy")}
                    </button>
                  )}
                  {!link.used_at && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={task.pending}
                      onClick={async () => {
                        if (
                          await confirm({ description: t("fitAdmin.removeInvite"), danger: true })
                        )
                          await task.run(async () => {
                            await profileMutation(`/api/v1/invites/${link.id}`, "DELETE");
                            refresh();
                          });
                      }}
                    >
                      {t("common.delete")}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </ProfileSection>
      <ProfileSection title={t("fitAdmin.users")}>
        <ul className="divide-y divide-base-300">
          {users?.map((account) => (
            <li key={account.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="font-medium">{account.login}</span>
              <div className="flex items-center gap-2">
                <select
                  aria-label={t("fitAdmin.role")}
                  className="select select-sm"
                  value={account.role}
                  disabled={task.pending || account.id === ownerId}
                  onChange={(event) => {
                    const role = event.target.value;
                    void task.run(async () => {
                      await profileMutation(`/api/v1/admin/users/${account.id}`, "PATCH", { role });
                      refresh();
                    });
                  }}
                >
                  <option value="user">{t("fitAdmin.user")}</option>
                  <option value="admin">{t("fitAdmin.admin")}</option>
                </select>
                {account.id !== ownerId && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={task.pending}
                    onClick={async () => {
                      if (
                        await confirm({
                          description: t("fitAdmin.deleteUser", { name: account.login }),
                          danger: true,
                        })
                      )
                        await task.run(async () => {
                          await profileMutation(`/api/v1/admin/users/${account.id}`, "DELETE");
                          refresh();
                        });
                    }}
                  >
                    {t("common.delete")}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </ProfileSection>
    </div>
  );
}
