import { date, doublePrecision, integer, jsonb, pgTable, serial, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { City, EventKind, Place, Status } from "@/lib/trip";

export const stays = pgTable("stays", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  city: text("city").$type<City>().notNull(),
  type: text("type").$type<"hotel" | "airbnb">().notNull(),
  bookedVia: text("booked_via").notNull(),
  checkIn: date("check_in").notNull(),
  checkOut: date("check_out").notNull(),
  status: text("status").$type<Status>().notNull().default("booked"),
  place: jsonb("place").$type<Place>().notNull(),
  confirmation: text("confirmation"),
  url: text("url"),
  address: text("address"),
  checkInTime: text("check_in_time"),
  checkOutTime: text("check_out_time"),
  price: text("price"),
  phone: text("phone"),
  notes: text("notes"),
});

export const events = pgTable("events", {
  id: text("id").primaryKey(),
  date: date("date").notNull(),
  sort: integer("sort").notNull().default(0),
  title: text("title").notNull(),
  kind: text("kind").$type<EventKind>().notNull(),
  status: text("status").$type<Status>().notNull(),
  time: text("time"),
  place: jsonb("place").$type<Place>(),
  to: jsonb("to").$type<Place>(),
  notes: text("notes"),
});

export const budgetLines = pgTable("budget_lines", {
  id: serial("id").primaryKey(),
  item: text("item").notNull(),
  amount: doublePrecision("amount").notNull(),
  sort: integer("sort").notNull().default(0),
});

// Files (confirmations, receipts, tickets) live in the Neon "uploads" bucket; rows hold the key.
export const attachments = pgTable("attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull(),
  filename: text("filename").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  eventId: text("event_id").references(() => events.id, { onDelete: "cascade" }),
  stayId: text("stay_id").references(() => stays.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
