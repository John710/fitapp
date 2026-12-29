import { getTranslations } from "next-intl/server";
import { WorkoutsScreen } from "@/components/strength/workouts";

export default async function Page() {
  const t = await getTranslations("strength");
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="font-semibold font-serif text-2xl">{t("title")}</h1>
      <WorkoutsScreen />
    </div>
  );
}
