import { foodJson } from "@/lib/server/food-catalog/http";
import {
  createProgressPhoto,
  listProgressPhotos,
  maxPhotoBytes,
} from "@/lib/server/wellbeing/body";
import { wellbeingRoute } from "@/lib/server/wellbeing/http";
import { progressPhotoInput } from "@/lib/server/wellbeing/schemas";

export const GET = wellbeingRoute(async ({ userId }) => foodJson(await listProgressPhotos(userId)));

export const POST = wellbeingRoute(async ({ userId, error }, request) => {
  if (Number(request.headers.get("content-length")) > maxPhotoBytes + 65_536)
    return error("wellbeing.invalidPhoto", 413);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const params = progressPhotoInput.safeParse({
    taken_on: form?.get("taken_on"),
    pose: form?.get("pose"),
  });
  if (!(file instanceof File) || !params.success) return error("errors.invalid_request", 400);
  if (file.size > maxPhotoBytes) return error("wellbeing.invalidPhoto", 413);
  const photo = await createProgressPhoto(
    userId,
    params.data.taken_on,
    params.data.pose,
    Buffer.from(await file.arrayBuffer()),
  );
  return photo ? foodJson(photo, 201) : error("wellbeing.invalidPhoto", 422);
});
