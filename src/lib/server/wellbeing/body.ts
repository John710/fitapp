import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { deleteReturning, insertReturning } from "@/db/helpers";
import { db, schema, writeBatch } from "@/db/index";
import { upsert } from "@/db/upsert";
import { utcTimestamp } from "@/lib/dates";
import { env } from "@/lib/env";
import { rasterContentType } from "@/lib/image-content";
import type { MeasurementSite, PhotoPose } from "@/lib/wellbeing";

const { bodyMeasurements, bodyCompositions, progressPhotos } = schema;
export const maxPhotoBytes = 10 * 1024 * 1024;
const photoDirectory = () => path.resolve(env.DATA_DIR ?? "data", "progress-photos");
const storagePath = (key: string) =>
  /^[\da-f-]{36}$/.test(key) ? path.join(photoDirectory(), key) : null;

export async function listMeasurements(
  userId: number,
  from: string,
  to: string,
  site?: MeasurementSite,
) {
  const rows = await db
    .select()
    .from(bodyMeasurements)
    .where(
      and(
        eq(bodyMeasurements.userId, userId),
        gte(bodyMeasurements.measuredOn, from),
        lte(bodyMeasurements.measuredOn, to),
        site ? eq(bodyMeasurements.site, site) : undefined,
      ),
    )
    .orderBy(asc(bodyMeasurements.measuredOn), asc(bodyMeasurements.site));
  return rows.map(({ measuredOn, site, valueCm }) => ({
    measured_on: measuredOn,
    site,
    value_cm: Number(valueCm),
  }));
}

export async function saveMeasurements(
  userId: number,
  measuredOn: string,
  sites: Partial<Record<MeasurementSite, number>>,
) {
  const now = utcTimestamp();
  const rows = Object.entries(sites).map(([site, value]) => ({
    userId,
    measuredOn,
    site,
    valueCm: value.toFixed(1),
    updatedAt: now,
  }));
  const remove = db
    .delete(bodyMeasurements)
    .where(and(eq(bodyMeasurements.userId, userId), eq(bodyMeasurements.measuredOn, measuredOn)));
  await writeBatch(rows.length ? [remove, db.insert(bodyMeasurements).values(rows)] : [remove]);
}

export async function getComposition(userId: number, measuredOn: string) {
  const [row] = await db
    .select()
    .from(bodyCompositions)
    .where(and(eq(bodyCompositions.userId, userId), eq(bodyCompositions.measuredOn, measuredOn)));
  return row
    ? {
        measured_on: row.measuredOn,
        body_fat_pct: row.bodyFatPct === null ? null : Number(row.bodyFatPct),
        muscle_pct: row.musclePct === null ? null : Number(row.musclePct),
      }
    : null;
}

export async function saveComposition(
  userId: number,
  measuredOn: string,
  data: { body_fat_pct: number | null; muscle_pct: number | null } | null,
) {
  if (!data) {
    await db
      .delete(bodyCompositions)
      .where(and(eq(bodyCompositions.userId, userId), eq(bodyCompositions.measuredOn, measuredOn)));
    return;
  }
  const set = {
    bodyFatPct: data.body_fat_pct?.toFixed(1) ?? null,
    musclePct: data.muscle_pct?.toFixed(1) ?? null,
    updatedAt: utcTimestamp(),
  };
  await upsert(
    bodyCompositions,
    { userId, measuredOn, ...set },
    [bodyCompositions.userId, bodyCompositions.measuredOn],
    set,
  );
}

function jpegSize(bytes: Buffer) {
  let offset = 2;
  while (offset + 8 < bytes.length && bytes[offset] === 255) {
    while (bytes[offset] === 255) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9 || offset + 2 > bytes.length) break;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) break;
    if ([0xc0, 0xc1, 0xc2, 0xc3].includes(marker) && length >= 8) {
      return { width: bytes.readUInt16BE(offset + 5), height: bytes.readUInt16BE(offset + 3) };
    }
    offset += length;
  }
  return null;
}

function webpSize(bytes: Buffer) {
  if (bytes.length < 30) return null;
  const chunk = bytes.toString("ascii", 12, 16);
  if (chunk === "VP8X")
    return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  if (chunk === "VP8L" && bytes[20] === 0x2f) {
    const bits = bytes.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff) };
  }
  if (chunk === "VP8 " && bytes.readUIntLE(23, 3) === 0x2a019d) {
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  }
  return null;
}

function photoPayload(row: typeof progressPhotos.$inferSelect) {
  return {
    id: row.id,
    taken_on: row.takenOn,
    pose: row.pose,
    width: row.width,
    height: row.height,
    size_bytes: row.sizeBytes,
  };
}

export async function listProgressPhotos(userId: number) {
  const rows = await db
    .select()
    .from(progressPhotos)
    .where(eq(progressPhotos.userId, userId))
    .orderBy(desc(progressPhotos.takenOn), desc(progressPhotos.id))
    .limit(200);
  return rows.map(photoPayload);
}

export async function createProgressPhoto(
  userId: number,
  takenOn: string,
  pose: PhotoPose,
  bytes: Buffer,
) {
  if (bytes.length > maxPhotoBytes) return null;
  const mime = rasterContentType(bytes);
  const dimensions =
    mime === "image/jpeg" ? jpegSize(bytes) : mime === "image/webp" ? webpSize(bytes) : null;
  if (
    !mime ||
    !dimensions ||
    Math.min(dimensions.width, dimensions.height) < 1 ||
    Math.max(dimensions.width, dimensions.height) > 1600
  )
    return null;
  const storageKey = randomUUID();
  const file = path.join(photoDirectory(), storageKey);
  await mkdir(photoDirectory(), { recursive: true, mode: 0o700 });
  await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
  // Keep the private file if the insert result is ambiguous after a connection loss.
  const photo = await insertReturning(
    progressPhotos,
    {
      userId,
      takenOn,
      pose,
      storageKey,
      mime,
      sizeBytes: bytes.length,
      ...dimensions,
    },
    progressPhotos.id,
  );
  return photoPayload(photo);
}

export async function readProgressPhoto(userId: number, id: number) {
  const [photo] = await db
    .select()
    .from(progressPhotos)
    .where(and(eq(progressPhotos.userId, userId), eq(progressPhotos.id, id)));
  const file = photo && storagePath(photo.storageKey);
  if (!file) return null;
  const bytes = await readFile(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  return bytes ? { bytes, mime: photo.mime } : null;
}

export async function removeProgressPhoto(userId: number, id: number) {
  const row = await deleteReturning(
    progressPhotos,
    progressPhotos.id,
    id,
    eq(progressPhotos.userId, userId),
  );
  const file = row && storagePath(row.storageKey);
  if (file)
    await rm(file, { force: true }).catch((error: NodeJS.ErrnoException) => {
      console.warn("Could not remove a retired progress photo", error.code);
    });
  return Boolean(row);
}
