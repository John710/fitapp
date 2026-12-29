import { notFound } from "next/navigation";
import { ExerciseProgress } from "@/components/strength/exercises";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) notFound();
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <ExerciseProgress id={id} />
    </div>
  );
}
