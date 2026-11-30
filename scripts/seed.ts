// Seeds Neon from scripts/trip-data.local.ts (gitignored). Run: npm run db:seed
// Wipes and re-inserts everything (statuses + attachments included). `--fresh-only` skips if data exists.
import { config } from "dotenv";
config({ path: ".env.local" });

import { budget, events, stays } from "./trip-data.local";

async function main() {
  const { db, schema } = await import("../src/db/index");
  const freshOnly = process.argv.includes("--fresh-only");
  const already = await db.select({ id: schema.events.id }).from(schema.events).limit(1);
  if (freshOnly && already.length) {
    console.log("Data already present; skipping seed.");
    process.exit(0);
  }
  await db.transaction(async (tx) => {
    await tx.delete(schema.attachments);
    await tx.delete(schema.expenses);
    await tx.delete(schema.events);
    await tx.delete(schema.stays);
    await tx.delete(schema.budgetLines);
    await tx.insert(schema.stays).values(stays);
    await tx.insert(schema.events).values(events.map((e, i) => ({ ...e, sort: i })));
    await tx.insert(schema.budgetLines).values(budget.map((b, i) => ({ ...b, sort: i })));
  });
  console.log(`Seeded ${stays.length} stays, ${events.length} events, ${budget.length} budget lines. Now run: npx tsx scripts/seed-expenses.ts && npx tsx scripts/set-place-queries.ts`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
