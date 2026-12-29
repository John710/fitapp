"use client";
import { useTranslations } from "next-intl";
import { Achievements } from "@/components/profile/achievements";
import { ProfilePage as SharedProfilePage } from "@/components/profile/profile-page";
import { useAuth } from "@/components/providers/auth-provider";
export default function ProfilePage() {
  const { user } = useAuth();
  const t = useTranslations("suiteProfile");
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <SharedProfilePage
        role={t(user?.role === "admin" ? "roleAdmin" : "roleUser")}
        signInPath="/login"
      />
      <Achievements />
    </div>
  );
}
