// Gives every place a `query` Google can resolve to the real spot (used by the map embeds
// instead of bare coordinates, which reverse-geocode to whatever building is nearest).
// Stays (hotel + Airbnbs) use their street address from the DB, so no booking details live in
// this public repo. Non-destructive. Run: npx tsx scripts/set-place-queries.ts
import { config } from "dotenv";
config({ path: ".env.local" });

export const PLACE_QUERIES: Record<string, string> = {
  "Arashiyama Bamboo Grove": "Arashiyama Bamboo Grove, Kyoto",
  "Dotonbori river cruise": "Tombori River Cruise, Dotonbori, Osaka",
  "Fujisawa · Enoshima": "Enoshima, Fujisawa, Kanagawa",
  "Fushimi Inari Taisha": "Fushimi Inari Taisha, Kyoto",
  "Gion · kimono rental": "Gion, Higashiyama Ward, Kyoto",
  "Keisei Ueno Station": "Keisei Ueno Station, Tokyo",
  "Kyoto Station": "Kyoto Station, Kyoto",
  "Lake Kawaguchiko · Chureito Pagoda": "Chureito Pagoda, Fujiyoshida, Yamanashi",
  "Narita Airport (NRT) · Terminal 1": "Narita International Airport Terminal 1",
  "Nippombashi Station": "Nippombashi Station, Osaka",
  "Sannenzaka": "Sannenzaka, Higashiyama Ward, Kyoto",
  "Shibuya Crossing": "Shibuya Scramble Crossing, Tokyo",
  "Shin-Osaka Station": "Shin-Osaka Station, Osaka",
  "Tokyo Disneyland": "Tokyo Disneyland, Urayasu, Chiba",
  "Tokyo Station": "Tokyo Station, Tokyo",
  "Universal Studios Japan": "Universal Studios Japan, Osaka",
};

async function main() {
  const { db, schema } = await import("../src/db/index");
  const { eq } = await import("drizzle-orm");
  const stays = await db.select().from(schema.stays);
  const q = new Map(Object.entries(PLACE_QUERIES));
  for (const s of stays) if (!q.has(s.place.name) && s.address) q.set(s.place.name, s.address);
  const withQuery = <T extends { name: string } | null>(p: T) => (p && q.has(p.name) ? { ...p, query: q.get(p.name)! } : p);

  let n = 0;
  for (const s of stays) {
    await db.update(schema.stays).set({ place: withQuery(s.place)! }).where(eq(schema.stays.id, s.id));
    n++;
  }
  for (const e of await db.select().from(schema.events)) {
    await db.update(schema.events).set({ place: withQuery(e.place ?? null), to: withQuery(e.to ?? null) }).where(eq(schema.events.id, e.id));
    n++;
  }
  const missing = [...new Set([...stays.map((s) => s.place.name)])].filter((name) => !q.has(name));
  console.log(`Updated ${n} rows. Places without a query: ${missing.length ? missing.join(", ") : "none"}`);
  process.exit(0);
}
if (process.argv[1]?.endsWith("set-place-queries.ts")) main().catch((e) => { console.error(e); process.exit(1); });
