// Trip types + pure helpers. Data lives in Neon Postgres (see src/db, src/lib/data.ts).

export const TRIP_YEAR = 2027;
export const TRIP_MONTH = 5; // From the ZIPAIR / Expedia / Airbnb confirmations: May 5–22, 2027.

export type Status = "booked" | "to-book" | "idea" | "no-booking";
export const STATUSES: Status[] = ["to-book", "booked", "idea", "no-booking"];
export type EventKind = "flight" | "train" | "activity" | "food" | "shopping" | "stay";
export type City = "Tokyo" | "Kyoto" | "Osaka";

export interface Place {
  name: string;
  lat: number;
  lng: number;
  /** true when we only know the area, not the exact address yet */
  approximate?: boolean;
  /** Text Google resolves to the real spot (name+city, or street address for Airbnbs). */
  query?: string;
}

export interface Attachment {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  eventId: string | null;
  stayId: string | null;
}

export interface Stay {
  id: string;
  name: string;
  city: City;
  type: "hotel" | "airbnb";
  bookedVia: string;
  checkIn: string; // ISO date
  checkOut: string; // ISO date
  status: Status;
  place: Place;
  confirmation?: string | null;
  url?: string | null;
  address?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  price?: string | null;
  phone?: string | null;
  notes?: string | null;
}

export interface TripEvent {
  id: string;
  date: string; // ISO date
  title: string;
  kind: EventKind;
  status: Status;
  time?: string | null;
  place?: Place | null;
  /** for trains/flights */
  to?: Place | null;
  notes?: string | null;
}

/** A budget category. `amount` = planned spend per person, in CAD. */
export interface BudgetLine {
  id: number;
  item: string;
  amount: number;
}

export type Currency = "CAD" | "USD" | "JPY";
export const CURRENCIES: Currency[] = ["CAD", "USD", "JPY"];

export interface Expense {
  id: string;
  budgetLineId: number | null;
  label: string;
  amount: number; // total, in `currency`
  currency: Currency;
  cadRate: number; // CAD per 1 unit of `currency`, frozen when added
  people: number; // travellers it covers
}

/** CAD per person for one expense. */
export const expenseCadPerPerson = (e: Expense) => (e.amount * e.cadRate) / Math.max(1, e.people);

export interface Trip {
  stays: Stay[];
  events: TripEvent[];
  budget: BudgetLine[];
  expenses: Expense[];
  attachments: Attachment[];
}

// ── Helpers ─────────────────────────────────────────────────────────────
export interface Day {
  date: string;
  index: number; // 1-based trip day
  city: City | "Travel";
  stay?: Stay;
  events: TripEvent[];
}

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export function tripDays({ stays, events }: Pick<Trip, "stays" | "events">): Day[] {
  const dates = [...stays.flatMap((s) => [s.checkIn, s.checkOut]), ...events.map((e) => e.date)].sort();
  if (!dates.length) return [];
  const start = toDate(dates[0]);
  const end = toDate(dates.at(-1)!);
  const out: Day[] = [];
  for (let t = start.getTime(), i = 1; t <= end.getTime(); t += 86_400_000, i++) {
    const date = new Date(t).toISOString().slice(0, 10);
    const stay = stays.find((s) => s.checkIn <= date && date < s.checkOut);
    const dayEvents = events.filter((e) => e.date === date);
    const travel = dayEvents.some((e) => e.kind === "train");
    out.push({ date, index: i, city: travel ? "Travel" : stay?.city ?? "Tokyo", stay, events: dayEvents });
  }
  return out;
}

export function fmt(iso: string, opts: Intl.DateTimeFormatOptions) {
  return toDate(iso).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });
}

export const nights = (s: Stay) => (toDate(s.checkOut).getTime() - toDate(s.checkIn).getTime()) / 86_400_000;

/** One leg in Google Maps with transit. (Maps URLs ignore waypoints in transit mode, so legs are separate.) */
export function legUrl(from: Place, to: Place) {
  const q = new URLSearchParams({
    api: "1",
    origin: from.query ?? `${from.lat},${from.lng}`,
    destination: to.query ?? `${to.lat},${to.lng}`,
    travelmode: "transit",
  });
  return `https://www.google.com/maps/dir/?${q}`;
}

/** Ordered stops for a day: start at where you slept, visit events, end at where you sleep. */
export function dayRoute(day: Day, days: Day[]): Place[] {
  const prev = days.find((x) => x.index === day.index - 1);
  const start = prev?.stay?.place ?? day.events[0]?.place;
  const stops: Place[] = [];
  if (start) stops.push(start);
  for (const e of day.events) {
    if (e.place) stops.push(e.place);
    if (e.to) stops.push(e.to);
  }
  if (day.stay) stops.push(day.stay.place);
  return stops.filter((p, i) => i === 0 || p.name !== stops[i - 1].name);
}
