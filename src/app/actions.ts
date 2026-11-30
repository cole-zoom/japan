"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db, schema } from "@/db";
import { TRIP_TAG } from "@/lib/data";
import { storage } from "@/lib/storage";
import { requireMember } from "@/lib/auth/members";
import { STATUSES, type Status } from "@/lib/trip";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel function bodies cap at 4.5 MB

export async function setEventStatus(id: string, status: Status) {
  await requireMember();
  if (!STATUSES.includes(status)) throw new Error("Bad status");
  await db.update(schema.events).set({ status }).where(eq(schema.events.id, id));
  updateTag(TRIP_TAG);
}

export async function uploadAttachment(formData: FormData) {
  await requireMember();
  const file = formData.get("file");
  const eventId = (formData.get("eventId") as string) || null;
  const stayId = (formData.get("stayId") as string) || null;
  if (!(file instanceof File) || file.size === 0) return { error: "No file" };
  if (file.size > MAX_BYTES) return { error: "Max 4 MB" };
  if (!eventId && !stayId) return { error: "Attach to an event or stay" };

  const safe = file.name.replace(/[^\w.\-]+/g, "_").slice(-80);
  const key = `attachments/${eventId ?? stayId}/${crypto.randomUUID()}-${safe}`;
  const contentType = file.type || "application/octet-stream";
  await storage().upload(key, file, { contentType });
  await db.insert(schema.attachments).values({ key, filename: file.name, contentType, size: file.size, eventId, stayId });
  updateTag(TRIP_TAG);
  return { ok: true };
}

export async function deleteAttachment(id: string) {
  await requireMember();
  const [row] = await db.delete(schema.attachments).where(eq(schema.attachments.id, id)).returning();
  if (row) await storage().delete(row.key);
  updateTag(TRIP_TAG);
}
