"use server";

import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db, schema } from "@/db";
import { requireMember } from "@/lib/auth/members";
import { TRIP_TAG } from "@/lib/data";
import { cadRate } from "@/lib/fx";
import { CURRENCIES, type Currency } from "@/lib/trip";

export async function setPlanned(lineId: number, amountPerPerson: number) {
  await requireMember();
  if (!Number.isFinite(amountPerPerson) || amountPerPerson < 0) return { error: "Enter a positive amount." };
  await db.update(schema.budgetLines).set({ amount: Math.round(amountPerPerson * 100) / 100 }).where(eq(schema.budgetLines.id, lineId));
  updateTag(TRIP_TAG);
  return { ok: true };
}

export async function addExpense(input: { lineId: number; label: string; amount: number; currency: Currency; people: number }) {
  await requireMember();
  const label = input.label.trim().slice(0, 120);
  if (!label) return { error: "Add a description." };
  if (!Number.isFinite(input.amount) || input.amount <= 0) return { error: "Enter an amount." };
  if (!CURRENCIES.includes(input.currency)) return { error: "Unsupported currency." };
  const people = input.people === 1 ? 1 : 2;
  let rate: number;
  try {
    rate = await cadRate(input.currency);
  } catch {
    return { error: "Couldn't get today's exchange rate. Try again." };
  }
  await db.insert(schema.expenses).values({ budgetLineId: input.lineId, label, amount: input.amount, currency: input.currency, cadRate: rate, people });
  updateTag(TRIP_TAG);
  return { ok: true };
}

export async function deleteExpense(id: string) {
  await requireMember();
  await db.delete(schema.expenses).where(eq(schema.expenses.id, id));
  updateTag(TRIP_TAG);
}
