"use server";

import { eq, max } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db, schema } from "@/db";
import { TRIP_TAG } from "@/lib/data";
import { storage } from "@/lib/storage";
import { requireMember } from "@/lib/auth/members";
import { STATUSES, type EventKind, type Place, type Status } from "@/lib/trip";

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

const KINDS: EventKind[] = ["activity", "food", "shopping", "train", "flight"];

export interface NewEvent {
  date: string;
  title: string;
  kind: EventKind;
  status: Status;
  time?: string;
  notes?: string;
  place?: Place | null;
  to?: Place | null;
}

const cleanPlace = (p: Place | null | undefined): Place | null =>
  p && typeof p.name === "string" && Number.isFinite(p.lat) && Number.isFinite(p.lng)
    ? { name: p.name.slice(0, 200), lat: p.lat, lng: p.lng, ...(p.query ? { query: String(p.query).slice(0, 300) } : {}) }
    : null;

/** Add an event to the end of its day. */
export async function addEvent(input: NewEvent) {
  await requireMember();
  const title = input.title?.trim();
  if (!title) return { error: "Give it a name" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { error: "Pick a day" };
  if (!KINDS.includes(input.kind)) return { error: "Pick a type" };
  if (!STATUSES.includes(input.status)) return { error: "Pick a status" };

  const [{ last }] = await db.select({ last: max(schema.events.sort) }).from(schema.events).where(eq(schema.events.date, input.date));
  await db.insert(schema.events).values({
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    date: input.date,
    sort: (last ?? 0) + 1,
    title: title.slice(0, 200),
    kind: input.kind,
    status: input.status,
    time: input.time?.trim().slice(0, 60) || null,
    notes: input.notes?.trim().slice(0, 2000) || null,
    place: cleanPlace(input.place),
    to: input.kind === "train" ? cleanPlace(input.to) : null,
  });
  updateTag(TRIP_TAG);
  return { ok: true };
}

/** Remove an event (and, via the FK cascade, its attachment rows; the files go too). */
export async function deleteEvent(id: string) {
  await requireMember();
  const files = await db.select({ key: schema.attachments.key }).from(schema.attachments).where(eq(schema.attachments.eventId, id));
  await db.delete(schema.events).where(eq(schema.events.id, id));
  await Promise.all(files.map((f) => storage().delete(f.key).catch(() => {})));
  updateTag(TRIP_TAG);
}
