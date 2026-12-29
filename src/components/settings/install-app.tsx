"use client";

import { useEffect, useState } from "react";
import { ProfileSection } from "@/components/profile/profile-ui";
import { useT } from "@/i18n/client";

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}

export function InstallApp() {
  const t = useT();
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const accept = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    };
    const complete = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", accept);
    window.addEventListener("appinstalled", complete);
    return () => {
      window.removeEventListener("beforeinstallprompt", accept);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);
  if (installed) return null;
  return (
    <div className="[@media(display-mode:standalone)]:hidden">
      <ProfileSection title={t("fitAdmin.appInstall")} hint={t("fitAdmin.installHint")}>
        {prompt && (
          <button
            type="button"
            className="btn btn-outline self-start"
            onClick={() => {
              setPrompt(null);
              void prompt.prompt().catch(() => undefined);
            }}
          >
            {t("fitAdmin.installButton")}
          </button>
        )}
      </ProfileSection>
    </div>
  );
}
