import { getTranslations } from "next-intl/server";
import { BodyScreen } from "@/components/wellbeing/body";

export default async function Page() {
  const t = await getTranslations("wellbeing");
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <h1 className="font-semibold font-serif text-2xl">{t("body")}</h1>
      <BodyScreen />
    </div>
  );
}
