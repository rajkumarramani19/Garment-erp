import Link from "next/link";
import clsx from "clsx";
import { KpiTile } from "@/components/store/kpi-tile";
import { PageHeader, Panel } from "@/components/store/panel";
import { AdsChart } from "@/components/store/sales-charts";
import { AD_PLATFORMS, adReturn, adTotals, costPerOrder, judgeCampaigns, type AdDay, type AdVerdict } from "@/lib/store/ads";
import { formatRupees } from "@/lib/store/format";
import { RANGES, between, parseRange, percentChange, productCost, rangeWindow, salesTotal } from "@/lib/store/metrics";
import { getAdCampaigns, getAdDays, getStoreOrders, getStoreProducts } from "@/lib/store/source";
import { DAY_MS, formatDay, startOfDay } from "@/lib/store/time";

const PERIODS = ["7d", "30d", "90d"] as const;
const MARKS: Record<AdVerdict, { icon: string; color: string; background: string; advice: string }> = {
  Earning: { icon: "▲", color: "var(--good)", background: "var(--chip-good)", advice: "Worth keeping, or spending a little more on." },
  "Just covering": { icon: "●", color: "var(--ink)", background: "var(--chip-warn)", advice: "Pays for itself, but leaves little. Try a new photo or offer." },
  "Losing money": { icon: "▼", color: "var(--bad)", background: "var(--chip-bad)", advice: "Costs more than it earns. Consider pausing it." },
  "Too early": { icon: "◷", color: "var(--ink-2)", background: "var(--well)", advice: "Ads are judged after 3 days." },
};
const times = (value: number) => `${value.toFixed(1)}×`;
const whole = (value: number) => Math.round(value).toLocaleString("en-IN");
const rupeesOrDash = (value: number | null) => (value === null ? "–" : formatRupees(value));

export default async function MarketingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const asked = parseRange((await searchParams).range);
  const range = asked === "12m" ? "90d" : asked;
  const now = Date.now();
  const { from, to, prevFrom, prevTo } = rangeWindow(range, now);
  const [campaigns, days, previousDays, allOrders, products] = await Promise.all([
    getAdCampaigns(now),
    getAdDays(from, to, now),
    getAdDays(prevFrom, prevTo, now),
    getStoreOrders(from, to, now),
    getStoreProducts(),
  ]);

  const orders = between(allOrders, from, to);
  const sales = salesTotal(orders);
  const margin = sales > 0 ? (sales - productCost(orders, products)) / sales : 0;
  const total = adTotals(days);
  const before = adTotals(previousDays);
  const cost = costPerOrder(total);
  const costBefore = costPerOrder(before);

  const byDay = new Map<number, AdDay[]>();
  for (let day = from; day < to; day += DAY_MS) byDay.set(day, []);
  for (const d of days) byDay.get(startOfDay(d.day))?.push(d);
  const daily = [...byDay].map(([day, list]) => ({ label: formatDay(day), spend: adTotals(list).spend, sales: adTotals(list).sales }));

  const platforms = AD_PLATFORMS.map((platform) => {
    const ids = new Set(campaigns.filter((c) => c.platform === platform).map((c) => c.id));
    return { platform, ...adTotals(days.filter((d) => ids.has(d.campaignId))) };
  });
  const topReturn = Math.max(...platforms.map(adReturn)) || 1;
  const results = judgeCampaigns(campaigns, days, margin, now);
  const losing = results.filter((r) => r.verdict === "Losing money");

  return (
    <>
      <PageHeader title="Marketing" note="What your Meta and Google ads cost, and what they bring back">
        <nav aria-label="Period" className="flex flex-wrap gap-2">
          {PERIODS.map((key) => (
            <Link key={key} href={`/marketing?range=${key}`} aria-current={key === range ? "true" : undefined} className={clsx("control", key === range && "control-primary")}>
              {RANGES[key].label.replace("Last ", "")}
            </Link>
          ))}
        </nav>
      </PageHeader>

      <div className="tiles grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile label="Ad spend" value={formatRupees(total.spend)} versus={sales > 0 ? `${((total.spend / sales) * 100).toFixed(1)}% of all your sales` : "in this period"} />
        <KpiTile label="Sales from ads" value={formatRupees(total.sales)} change={percentChange(total.sales, before.sales)} versus="vs period before" />
        <KpiTile label="Back for each ₹1" value={`₹${adReturn(total).toFixed(2)}`} change={percentChange(adReturn(total), adReturn(before))} versus="vs period before" />
        <KpiTile label="Ad cost per order" value={rupeesOrDash(cost)} change={cost !== null && costBefore !== null ? percentChange(cost, costBefore) : null} lowerIsBetter versus="vs period before" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel title="Spend and sales from ads" note={RANGES[range].label} className="xl:col-span-2">
          <AdsChart data={daily} />
        </Panel>
        <Panel title="Meta and Google" note="Sales for each rupee spent">
          <ul className="space-y-5">
            {platforms.map((p) => (
              <li key={p.platform} className="text-sm">
                <div className="mb-1 flex justify-between gap-2"><span className="font-medium">{p.platform}</span><strong>{times(adReturn(p))}</strong></div>
                <div className="well h-2 overflow-hidden"><div data-grow="x" className="h-full rounded-r" style={{ width: `${(adReturn(p) / topReturn) * 100}%`, background: "var(--s1)" }} /></div>
                <p className="muted mt-1.5">{formatRupees(p.spend)} spent, {formatRupees(p.sales)} back, {whole(p.orders)} orders</p>
              </li>
            ))}
          </ul>
          <p className="muted mt-5 border-t border-[var(--line)] pt-4 text-sm">These are the sales Meta and Google say came from ads. Both can claim the same order, so the real figure can be lower.</p>
        </Panel>
      </div>

      <Panel
        title="Your ads"
        note={losing.length ? `${losing.length} ${losing.length === 1 ? "ad is" : "ads are"} losing money: ${formatRupees(-losing.reduce((sum, r) => sum + r.profit, 0))} in this period` : "No ad is losing money in this period"}
        className="mt-4"
      >
        {!results.length && <p className="muted py-4 text-sm">No ads ran in this period.</p>}
        <ul className="grid gap-3 xl:grid-cols-2">
          {results.map((r) => {
            const mark = MARKS[r.verdict];
            const figures = [
              ["Spent", formatRupees(r.spend)],
              ["Sales", formatRupees(r.sales)],
              ["Return", times(adReturn(r))],
              [r.profit < 0 ? "Loss" : "Profit", formatRupees(Math.abs(r.profit))],
            ];
            return (
              <li key={r.campaign.id} data-ad className="well p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0"><span className="block font-medium">{r.campaign.name}</span><span className="muted text-sm">{r.campaign.platform} · {whole(r.clicks)} clicks · {whole(r.orders)} {Math.round(r.orders) === 1 ? "order" : "orders"}</span></p>
                  <span className="chip text-xs leading-6" style={{ color: mark.color, background: mark.background }}><span aria-hidden="true">{mark.icon} </span>{r.verdict}</span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  {figures.map(([label, value]) => <div key={label}><dt className="muted">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
                </dl>
                <p className="muted mt-3 text-sm">{mark.advice}</p>
              </li>
            );
          })}
        </ul>
        {margin > 0 && <p className="muted mt-4 text-sm">After product cost you keep about {Math.round(margin * 100)}% of each sale, so an ad must bring back at least ₹{(1 / margin).toFixed(2)} for each ₹1 to cover itself. Delivery costs are not counted.</p>}
      </Panel>
    </>
  );
}
