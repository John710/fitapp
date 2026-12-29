import { getTranslations } from "next-intl/server";
import { HabitsScreen } from "@/components/wellbeing/habits";

export default async function Page() {
  const t = await getTranslations("wellbeing");
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="font-semibold font-serif text-2xl">{t("habits")}</h1>
      <HabitsScreen />
    </div>
  );
}
