import Link from "next/link";
import { BestSellers } from "@/components/store/best-sellers";
import { Icon } from "@/components/store/icons";
import { KpiTile } from "@/components/store/kpi-tile";
import { OrdersTable } from "@/components/store/orders-table";
import { PageHeader, Panel } from "@/components/store/panel";
import { MonthlySalesChart, SalesTrendChart } from "@/components/store/sales-charts";
import { SalesGauge } from "@/components/store/sales-gauge";
import { formatRupees } from "@/lib/store/format";
import {
  averageOrderValue, bestSellers, between, condense, dailySeries, monthlySales, percentChange,
  productCost, rangeWindow, salesTotal, soldOrders,
} from "@/lib/store/metrics";
import { productResults } from "@/lib/store/products";
import { getAdSpend, getStoreOrders, getStoreProducts } from "@/lib/store/source";
import { STORE_TIMEZONE } from "@/lib/store/config";
import { DAY_MS, startOfDay, startOfMonth } from "@/lib/store/time";

export default async function StoreHomePage() {
  const now = Date.now();
  const end = now + 1;
  const today = startOfDay(now);
  const month = startOfMonth(now);
  const lastMonth = startOfMonth(now, -1);
  // compare with last month up to the same point, never running into this month
  const lastMonthEnd = Math.min(lastMonth + (end - month), month);
  const window30 = rangeWindow("30d", now);

  const [orders, products, adsMonth, adsLastMonth] = await Promise.all([
    getStoreOrders(startOfMonth(now, -11), end, now),
    getStoreProducts(),
    getAdSpend(month, end),
    getAdSpend(lastMonth, lastMonthEnd),
  ]);

  const todayOrders = between(orders, today, end);
  const yesterdayOrders = between(orders, today - DAY_MS, end - DAY_MS);
  const monthOrders = between(orders, month, end);
  const lastMonthOrders = between(orders, lastMonth, lastMonthEnd);
  const last30 = between(orders, window30.from, window30.to);

  const profit = (list: typeof orders, ads: number) => salesTotal(list) - productCost(list, products) - ads;
  const monthSales = salesTotal(monthOrders);
  const adReturn = adsMonth > 0 ? monthSales / adsMonth : 0;
  const lastAdReturn = adsLastMonth > 0 ? salesTotal(lastMonthOrders) / adsLastMonth : 0;

  const salesByDay = dailySeries(last30, window30.from, window30.to, salesTotal);
  const previousByDay = dailySeries(
    between(orders, window30.prevFrom, window30.from), window30.prevFrom, window30.from, salesTotal
  );
  const trend = salesByDay.map((d, i) => ({ label: d.label, current: d.value, previous: previousByDay[i].value }));
  const spark = (measure: (o: typeof orders) => number) =>
    condense(dailySeries(last30, window30.from, window30.to, measure).map((d) => d.value));

  const toPack = orders.filter((o) => o.status === "New").length;
  const toRestock = productResults(products, last30, [], 30).filter((p) => p.state === "low" || p.state === "out").length;
  const toShip = orders.filter((o) => o.status === "Packed").length;

  const monthName = new Date(now).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: STORE_TIMEZONE });
  const elapsed = (end - month) / (startOfMonth(now, 1) - month);

  return (
    <>
      <PageHeader title="Home" note="Today and this month, compared with the same point last time">
        <p className="muted flex items-center gap-2 text-sm"><Icon name="clock" />{monthName}, month to date</p>
        <div className="flex gap-2">
          <Link href="/orders?status=Open#orders" className="control"><Icon name="cart" />Open orders ({toPack + toShip})</Link>
          <a href="/orders/export?range=30d" download className="control control-primary"><Icon name="download" />Export</a>
        </div>
      </PageHeader>

      <div className="tiles grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <KpiTile label="Sales today" value={formatRupees(salesTotal(todayOrders))} change={percentChange(salesTotal(todayOrders), salesTotal(yesterdayOrders))} versus="vs yesterday by now" trend={spark(salesTotal)} />
        <KpiTile label="Sales this month" value={formatRupees(monthSales)} change={percentChange(monthSales, salesTotal(lastMonthOrders))} versus="vs last month by now" trend={spark(salesTotal)} />
        <KpiTile label="Orders this month" value={soldOrders(monthOrders).length.toLocaleString("en-IN")} change={percentChange(soldOrders(monthOrders).length, soldOrders(lastMonthOrders).length)} versus="vs last month by now" trend={spark((o) => soldOrders(o).length)} color="var(--s3)" />
        <KpiTile label="Average order" value={formatRupees(averageOrderValue(monthOrders))} change={percentChange(averageOrderValue(monthOrders), averageOrderValue(lastMonthOrders))} versus="vs last month by now" trend={spark(averageOrderValue)} color="var(--s2)" />
        <KpiTile label="Profit this month" value={formatRupees(profit(monthOrders, adsMonth))} change={percentChange(profit(monthOrders, adsMonth), profit(lastMonthOrders, adsLastMonth))} versus="after product cost and ads" />
        <KpiTile label="Return on ad spend" value={`${adReturn.toFixed(1)}×`} change={percentChange(adReturn, lastAdReturn)} versus={`all sales, on ${formatRupees(adsMonth)} of ads`} />
      </div>

      <Panel title="To do now" note="Waiting on your team" className="mt-4">
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { label: "New orders to pack", count: toPack, href: "/orders?range=30d&status=New#orders" },
            { label: "Packed, waiting for courier", count: toShip, href: "/orders?range=30d&status=Packed#orders" },
            { label: "Products to restock", count: toRestock, href: "/products" },
          ].map((t) => (
            <Link key={t.href} href={t.href} className="well flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-sm">{t.label}</span>
              <span data-count className="text-xl font-semibold">{t.count}</span>
            </Link>
          ))}
        </div>
      </Panel>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <SalesGauge sales={monthSales} lastMonth={salesTotal(between(orders, lastMonth, month))} elapsed={elapsed} />
        <Panel title="Sales by month" note="Last 12 months. This month so far is the solid bar." className="xl:col-span-2">
          <MonthlySalesChart data={monthlySales(orders, now)} />
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel title="Sales by day" note="Cancelled orders are left out" className="xl:col-span-2">
          <SalesTrendChart data={trend} />
        </Panel>
        <BestSellers today={bestSellers(todayOrders, products)} month={bestSellers(monthOrders, products)} />
      </div>

      <Panel title="Latest orders" className="mt-4" aside={<Link href="/orders" className="control">All orders</Link>}>
        <OrdersTable orders={orders.slice(-8).reverse()} />
      </Panel>
    </>
  );
}
