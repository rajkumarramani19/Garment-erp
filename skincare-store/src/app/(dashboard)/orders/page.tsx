import Link from "next/link";
import clsx from "clsx";
import { IndiaMap } from "@/components/store/india-map";
import { KpiTile } from "@/components/store/kpi-tile";
import { DeliveryColumns, OrderClock, PaymentRings, StatusBar } from "@/components/store/order-charts";
import { OrdersTable } from "@/components/store/orders-table";
import { PageHeader, Panel } from "@/components/store/panel";
import { PROMISED_DELIVERY_DAYS } from "@/lib/store/config";
import { formatRupees } from "@/lib/store/format";
import {
  ORDER_FILTERS, RANGES, averageOrderValue, between, condense, dailySeries, deliveryDayCounts, filterOrders, onTimeShare,
  ordersByHour, ordersByPayment, ordersByState, ordersByStatus, parseRange, parseOrderFilter, percentChange, rangeWindow, type RangeKey,
} from "@/lib/store/metrics";
import { getStoreOrders } from "@/lib/store/source";

const PAGE_SIZE = 20;
type Params = Record<string, string | string[] | undefined>;
const text = (value: Params[string]) => (typeof value === "string" ? value : "");

export default async function StoreOrdersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const range = parseRange(params.range);
  const query = text(params.q);
  const status = parseOrderFilter(params.status);

  const now = Date.now();
  const { from, to, prevFrom, prevTo } = rangeWindow(range, now);
  const all = await getStoreOrders(prevFrom, to, now);
  const orders = between(all, from, to);
  const previous = between(all, prevFrom, prevTo);

  const onTime = onTimeShare(orders);
  const previousOnTime = onTimeShare(previous);
  const inTransit = orders.filter((o) => o.status === "In transit").length;
  const spark = (measure: (o: typeof orders) => number) =>
    condense(dailySeries(orders, from, to, measure).map((d) => d.value));

  const matches = filterOrders(orders, query, status).reverse();
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(text(params.page))) || 1));

  function link(path: string, changes: { range?: RangeKey; page?: number }) {
    const next = new URLSearchParams({ range: changes.range ?? range });
    if (query) next.set("q", query);
    if (status) next.set("status", status);
    if (changes.page) next.set("page", String(changes.page));
    return `${path}?${next}`;
  }

  return (
    <>
      <PageHeader title="Orders" note="From your shop to the customer's door">
        <nav aria-label="Period" className="flex flex-wrap gap-2">
          {(Object.keys(RANGES) as RangeKey[]).map((key) => (
            <Link key={key} href={link("/orders", { range: key })} aria-current={key === range ? "true" : undefined} className={clsx("control", key === range && "control-primary")}>
              {RANGES[key].label.replace("Last ", "")}
            </Link>
          ))}
        </nav>
      </PageHeader>

      <div className="tiles grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile label="Orders" value={orders.length.toLocaleString("en-IN")} change={percentChange(orders.length, previous.length)} versus="vs period before" trend={spark((o) => o.length)} />
        <KpiTile label="Average order" value={formatRupees(averageOrderValue(orders))} change={percentChange(averageOrderValue(orders), averageOrderValue(previous))} versus="vs period before" trend={spark(averageOrderValue)} color="var(--s2)" />
        <KpiTile label="Delivered on time" value={onTime === null ? "–" : `${(onTime * 100).toFixed(1)}%`} change={onTime !== null && previousOnTime !== null ? (onTime - previousOnTime) * 100 : null} unit=" pts" versus={`within ${PROMISED_DELIVERY_DAYS} days`} />
        <KpiTile label="In transit" value={inTransit.toLocaleString("en-IN")} versus="with the courier right now" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel title="Where orders ship" note={RANGES[range].label} className="xl:col-span-2">
          <IndiaMap states={ordersByState(orders)} total={orders.length || 1} />
        </Panel>
        <Panel title="When people order" note="Orders by hour of the day">
          <OrderClock hours={ordersByHour(orders)} />
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Order status" note={`${orders.length.toLocaleString("en-IN")} orders`}>
          <StatusBar data={ordersByStatus(orders)} />
        </Panel>
        <Panel title="Delivery time" note="Days from order to doorstep">
          <DeliveryColumns data={deliveryDayCounts(orders)} />
        </Panel>
        <Panel title="Payment methods" note="Share of orders" className="md:col-span-2 xl:col-span-1">
          <PaymentRings data={ordersByPayment(orders)} />
        </Panel>
      </div>

      <div id="orders" className="mt-4 scroll-mt-4">
        <Panel
          title={status === "Open" ? "Open orders" : "All orders"}
          note={`${matches.length.toLocaleString("en-IN")} ${matches.length === 1 ? "order" : "orders"}`}
          aside={<a href={link("/orders/export", {})} download className="control control-primary">Export to Excel (CSV)</a>}
        >
          <form action="/orders#orders" className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="range" value={range} />
            <input key={`q-${query}`} name="q" defaultValue={query} placeholder="Order, customer or city" aria-label="Search orders" className="control w-full min-w-0 !justify-start !text-base sm:w-72" />
            <select key={`s-${status}`} name="status" defaultValue={status} aria-label="Status" className="control">
              <option value="">Any status</option>
              {ORDER_FILTERS.map((s) => <option key={s} value={s}>{s === "Open" ? "Open (to pack or send)" : s}</option>)}
            </select>
            <button type="submit" className="control">Search</button>
          </form>

          <OrdersTable orders={matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} />

          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-2 text-sm">
              {page > 1 ? <Link className="control" href={`${link("/orders", { page: page - 1 })}#orders`}>Newer</Link> : <span />}
              <span className="muted">Page {page} of {pages}</span>
              {page < pages ? <Link className="control" href={`${link("/orders", { page: page + 1 })}#orders`}>Older</Link> : <span />}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
