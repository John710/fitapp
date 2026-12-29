import { notFound } from "next/navigation";
import { FamilyGroup } from "@/components/family/group";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) notFound();
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <FamilyGroup id={id} />
    </div>
  );
}
