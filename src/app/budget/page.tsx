import { getTrip } from "@/lib/data";
import { PageHeader } from "@/components/ui";

const money = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function BudgetPage() {
  const { budget } = await getTrip();
  const total = budget.reduce((s, b) => s + b.amount, 0);
  const max = Math.max(...budget.map((b) => b.amount));

  return (
    <>
      <PageHeader title="Budget" />
      <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-6 md:py-8">
        <div className="rounded-xl bg-white shadow-card">
          <div className="flex items-baseline justify-between border-b border-line px-4 py-4">
            <div>
              <div className="text-[12px] font-medium text-muted">Total planned · per person</div>
              <div className="display text-[28px] font-semibold tabular-nums">{money(total)}</div>
            </div>
          </div>
          <ul className="divide-y divide-line-soft">
            {budget.map((b) => (
              <li key={b.item} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3">
                <span className="font-medium">{b.item}</span>
                <span className="tabular-nums text-ink-2">{money(b.amount)}</span>
                <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-line-soft">
                  <div className="h-full rounded-full bg-pink" style={{ width: `${(b.amount / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
