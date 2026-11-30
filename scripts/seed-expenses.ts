// Adds the booked costs from trip-data.local.ts as expenses. Non-destructive: skips any
// expense whose label already exists. Run: npx tsx scripts/seed-expenses.ts
import { config } from "dotenv";
config({ path: ".env.local" });

import { bookedExpenses } from "./trip-data.local";
import { cadRate } from "../src/lib/fx";

async function main() {
  const { db, schema } = await import("../src/db/index");
  const lines = await db.select().from(schema.budgetLines);
  const existing = new Set((await db.select({ label: schema.expenses.label }).from(schema.expenses)).map((e) => e.label));
  let added = 0;
  for (const e of bookedExpenses) {
    if (existing.has(e.label)) continue;
    const line = lines.find((l) => l.item === e.line);
    if (!line) throw new Error(`No budget line named "${e.line}"`);
    const rate = await cadRate(e.currency);
    await db.insert(schema.expenses).values({
      budgetLineId: line.id, label: e.label, amount: e.amount, currency: e.currency, cadRate: rate,
      people: e.people, stayId: e.stayId ?? null, eventId: e.eventId ?? null,
    });
    console.log(`+ ${e.label}: ${e.amount} ${e.currency} @ ${rate} CAD`);
    added++;
  }
  console.log(`Added ${added}, skipped ${bookedExpenses.length - added}.`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
