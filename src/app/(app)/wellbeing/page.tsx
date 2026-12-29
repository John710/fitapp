import { getTranslations } from "next-intl/server";
import { CheckinsScreen } from "@/components/wellbeing/checkins";
import { isDiaryDate } from "@/lib/food-diary";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const [t, { date }] = await Promise.all([getTranslations("wellbeing"), searchParams]);
  const selected = isDiaryDate(date) ? date : undefined;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="font-semibold font-serif text-2xl">{t("title")}</h1>
      <CheckinsScreen key={selected ?? "today"} initialDate={selected} />
    </div>
  );
}
