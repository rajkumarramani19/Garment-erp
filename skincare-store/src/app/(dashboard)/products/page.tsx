import Link from "next/link";
import clsx from "clsx";
import { KpiTile } from "@/components/store/kpi-tile";
import { PageHeader, Panel } from "@/components/store/panel";
import { ProductImage } from "@/components/store/product-image";
import { LOW_STOCK_DAYS } from "@/lib/store/config";
import { parseKey } from "@/lib/store/customers";
import { formatRupees } from "@/lib/store/format";
import { between, percentChange, rangeWindow } from "@/lib/store/metrics";
import { productResults, type StockState } from "@/lib/store/products";
import { getStoreOrders, getStoreProducts } from "@/lib/store/source";

const SHOW = { all: "All", low: "Running low", out: "Out of stock" } as const;
const STATES: Record<StockState, { icon: string; label: string; color: string; background: string }> = {
  ok: { icon: "✓", label: "In stock", color: "var(--good)", background: "var(--chip-good)" },
  low: { icon: "!", label: "Running low", color: "var(--ink)", background: "var(--chip-warn)" },
  out: { icon: "✕", label: "Out of stock", color: "var(--bad)", background: "var(--chip-bad)" },
  untracked: { icon: "–", label: "Stock not counted", color: "var(--ink-2)", background: "var(--well)" },
};

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const show = parseKey(SHOW, (await searchParams).show, "all");
  const now = Date.now();
  const { from, to, prevFrom, prevTo } = rangeWindow("30d", now);
  const [orders, products] = await Promise.all([getStoreOrders(prevFrom, to, now), getStoreProducts()]);
  const results = productResults(products, between(orders, from, to), between(orders, prevFrom, prevTo), 30);

  const count = (state: StockState) => results.filter((r) => r.state === state).length;
  const units = results.reduce((sum, r) => sum + r.units, 0);
  const previousUnits = results.reduce((sum, r) => sum + r.previousUnits, 0);
  const listed = results.filter((r) => show === "all" || r.state === show);
  const counts = { all: results.length, low: count("low"), out: count("out") };

  return (
    <>
      <PageHeader title="Products" note="What sells, what earns and what to restock" />

      <div className="tiles grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile label="Products" value={String(results.length)} versus="in your shop" />
        <KpiTile label="Units sold" value={units.toLocaleString("en-IN")} change={percentChange(units, previousUnits)} versus="vs 30 days before" />
        <KpiTile label="Running low" value={String(counts.low)} versus={`${LOW_STOCK_DAYS} days of stock or less`} />
        <KpiTile label="Out of stock" value={String(counts.out)} versus="customers can't order these" />
      </div>

      <Panel
        title="Your products"
        note="Best sellers first, last 30 days"
        className="mt-4"
        aside={
          <nav aria-label="Show products" className="flex flex-wrap gap-2">
            {(Object.keys(SHOW) as (keyof typeof SHOW)[]).map((key) => (
              <Link key={key} href={key === "all" ? "/products" : `/products?show=${key}`} aria-current={key === show ? "true" : undefined} className={clsx("control", key === show && "control-primary")}>
                {SHOW[key]} ({counts[key]})
              </Link>
            ))}
          </nav>
        }
      >
        {!listed.length && <p className="muted py-6 text-center text-sm">Nothing here. Good news!</p>}
        <ul className="grid gap-3 xl:grid-cols-2">
          {listed.map(({ product, units: sold, previousUnits: before, sales, margin, daysLeft, state }) => {
            const s = STATES[state];
            const change = percentChange(sold, before);
            const figures = [
              ["Sold", `${sold.toLocaleString("en-IN")}${change === null ? "" : ` (${change < 0 ? "▼" : "▲"} ${Math.abs(Math.round(change))}%)`}`],
              ["Sales", formatRupees(sales)],
              ["Left", product.stock === null ? "–" : product.stock.toLocaleString("en-IN")],
              ["Margin", margin === null ? "–" : `${Math.round(margin * 100)}%`],
            ];
            return (
              <li key={product.id} className="well p-4">
                <div className="flex items-start gap-3">
                  <ProductImage product={product} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{product.name}</p>
                    <p className="muted text-sm">{formatRupees(product.price)}</p>
                  </div>
                </div>
                <p className="mt-3 text-sm">
                  <span className="chip text-xs leading-6" style={{ color: s.color, background: s.background }}><span aria-hidden="true">{s.icon} </span>{s.label}</span>{" "}
                  {daysLeft !== null && state !== "out" && <span className="muted">lasts about {daysLeft} {daysLeft === 1 ? "day" : "days"}</span>}
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  {figures.map(([label, value]) => (
                    <div key={label}><dt className="muted">{label}</dt><dd className="font-semibold">{value}</dd></div>
                  ))}
                </dl>
              </li>
            );
          })}
        </ul>
        <p className="muted mt-4 text-sm">Margin is what is left of the price after the product&apos;s cost, before ads and delivery.</p>
      </Panel>
    </>
  );
}
