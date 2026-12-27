import "server-only";
import { adReturn, adTotals, judgeCampaigns } from "./ads";
import { STORE_NAME, PROMISED_DELIVERY_DAYS } from "./config";
import { inGroup, summariseCustomers } from "./customers";
import { formatRupees } from "./format";
import { judgePosts } from "./instagram";
import type { JarvisLink, JarvisTopic } from "./jarvis-topics";
import { isOpen } from "./live";
import {
  averageOrderValue, bestSellers, between, dailySeries, monthlySales, onTimeShare, ordersByPayment, ordersByState,
  percentChange, productCost, rangeWindow, salesTotal, soldOrders,
} from "./metrics";
import { productResults } from "./products";
import {
  USING_SAMPLE_DATA, getAdCampaigns, getAdDays, getAdSpend, getFollowers, getInstagramPosts, getStoreOrders, getStoreProducts,
} from "./source";
import { DAY_MS, formatDateTime, startOfDay, startOfMonth } from "./time";

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
const names = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0] ?? "");

function versus(current: number, previous: number, when: string): string {
  const change = percentChange(current, previous);
  if (change === null) return `with nothing to compare from ${when}`;
  if (Math.abs(change) < 1) return `about the same as ${when}`;
  return `${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(0)}% on ${when}`;
}

/** What Jarvis knows: ready answers by topic, worked out the same way as the pages, and extra detail for the AI. */
export async function getJarvisKnowledge(now: number): Promise<{ topics: JarvisTopic[]; details: string }> {
  const end = now + 1;
  const today = startOfDay(now);
  const month = startOfMonth(now);
  const lastMonth = startOfMonth(now, -1);
  const lastMonthEnd = Math.min(lastMonth + (end - month), month);
  const { from, to, prevFrom, prevTo } = rangeWindow("30d", now);
  const year = rangeWindow("12m", now).from;
  const quarter = rangeWindow("90d", now).from;
  const [loaded, products, adsMonth, campaigns, adDays, recentPosts, followers] = await Promise.all([
    getStoreOrders(Math.min(year, startOfMonth(now, -11)), end, now),
    getStoreProducts(),
    getAdSpend(month, end),
    getAdCampaigns(now),
    getAdDays(from, to, now),
    getInstagramPosts(quarter, to, now),
    getFollowers(from, to),
  ]);

  const orders = between(loaded, startOfMonth(now, -11), end);
  const todays = between(orders, today, end);
  const yesterdays = between(orders, today - DAY_MS, end - DAY_MS);
  const thisMonth = between(orders, month, end);
  const sameLastMonth = between(orders, lastMonth, lastMonthEnd);
  const last30 = between(orders, from, to);

  const salesToday = salesTotal(todays);
  const salesMonth = salesTotal(thisMonth);
  const profit = salesMonth - productCost(thisMonth, products) - adsMonth;
  const toPack = orders.filter((o) => o.status === "New").length;
  const toShip = orders.filter((o) => o.status === "Packed").length;
  const oldest = orders.find(isOpen);

  const results = productResults(products, last30, between(orders, prevFrom, prevTo), 30);
  const out = results.filter((r) => r.state === "out").map((r) => r.product.name);
  const low = results.filter((r) => r.state === "low").map((r) => `${r.product.name} (about ${count(r.daysLeft ?? 0, "day")} left)`);
  const best = bestSellers(thisMonth, products);

  const sales30 = salesTotal(last30);
  const margin = sales30 > 0 ? (sales30 - productCost(last30, products)) / sales30 : 0;
  const ads = adTotals(adDays);
  const judged = judgeCampaigns(campaigns, adDays, margin, now);
  const losing = judged.filter((r) => r.verdict === "Losing money");
  const topAd = judged.find((r) => r.verdict === "Earning");

  const customers = summariseCustomers(between(loaded, year, end));
  const inGroupCount = (group: "new" | "returning" | "quiet") => customers.filter((c) => inGroup(c, group, now)).length;
  const newCustomers = inGroupCount("new");

  const gained = followers.reduce((sum, d) => sum + d.gained, 0);
  const total = followers[followers.length - 1]?.total ?? 0;
  // judged against the last 90 days, as on the Instagram page
  const graded = judgePosts(recentPosts, now).filter((p) => p.postedAt >= from);
  const working = graded.filter((p) => p.verdict === "Working well").sort((a, b) => b.reach - a.reach);
  const weak = graded.filter((p) => p.verdict === "Not working").length;

  const onTime = onTimeShare(last30);
  const returned = last30.filter((o) => o.status === "Returned").length;
  const cancelled = last30.filter((o) => o.status === "Cancelled").length;

  const topic = (id: JarvisTopic["id"], brief: string, text: string, href: JarvisLink): JarvisTopic => ({ id, brief, text, href });
  const topics = [
    topic("sales",
      `${formatRupees(salesToday)} sold today, ${versus(salesToday, salesTotal(yesterdays), "yesterday by now")}`,
      `Today you have sold ${formatRupees(salesToday)} from ${count(soldOrders(todays).length, "order")}, ${versus(salesToday, salesTotal(yesterdays), "yesterday by this time")}.\n\nThis month is ${formatRupees(salesMonth)} so far, ${versus(salesMonth, salesTotal(sameLastMonth), "last month by now")}. The average order is ${formatRupees(averageOrderValue(thisMonth))}, and profit after product cost and ads is ${formatRupees(profit)}.`,
      "/"),
    topic("orders",
      toPack + toShip ? `${count(toPack, "order")} to pack, ${toShip} packed and waiting for the courier` : "No orders are waiting",
      toPack + toShip
        ? `You have ${count(toPack + toShip, "open order")}: ${toPack} still to pack and ${toShip} packed, waiting for the courier.${oldest ? ` The oldest is ${oldest.number}, from ${formatDateTime(oldest.createdAt)}. I would start there.` : ""}`
        : "Nothing is waiting. Every order is packed and on its way.",
      "/shipping"),
    topic("stock",
      out.length + low.length ? `${out.length} out of stock, ${low.length} running low` : "Stock looks fine",
      [out.length && `Out of stock: ${names(out)}.`, low.length && `Running low: ${names(low)}.`].filter(Boolean).join("\n\n") || "No product is out of stock or running low.",
      "/products"),
    topic("best",
      best.length ? `${best[0].product.name} is this month's best seller` : "Nothing sold yet this month",
      best.length ? `Best sellers this month:\n${best.map((b, i) => `${i + 1}. ${b.product.name}: ${b.units} sold, ${formatRupees(b.sales)}`).join("\n")}` : "Nothing has sold yet this month.",
      "/products"),
    topic("ads",
      losing.length ? `${count(losing.length, "ad is", "ads are")} losing money` : "No ad is losing money",
      `In the last 30 days you spent ${formatRupees(ads.spend)} on ads, and Meta and Google say they brought back ${formatRupees(ads.sales)}. That is ₹${adReturn(ads).toFixed(2)} for each ₹1.\n\n${
        losing.length ? `Losing money: ${names(losing.map((r) => `${r.campaign.name} on ${r.campaign.platform} (${formatRupees(-r.profit)} lost)`))}. Consider pausing.` : "No ad is losing money."
      }${topAd ? `\n\nBest one: ${topAd.campaign.name} on ${topAd.campaign.platform}, about ${formatRupees(topAd.profit)} profit.` : ""}`,
      "/marketing"),
    topic("instagram",
      `${gained < 0 ? "Lost" : "Gained"} ${count(Math.abs(gained), "Instagram follower")} in 30 days`,
      `You have ${total.toLocaleString("en-IN")} followers, ${Math.abs(gained).toLocaleString("en-IN")} ${gained < 0 ? "fewer" : "more"} than 30 days ago.\n\nOf ${count(graded.length, "post")}, ${working.length} worked well and ${weak} did not.${working[0] ? ` The best was a ${working[0].type.toLowerCase()}, "${working[0].caption}", seen by ${working[0].reach.toLocaleString("en-IN")} people.` : ""}`,
      "/instagram"),
    topic("customers",
      `${count(newCustomers, "new customer")} in 30 days`,
      `${count(customers.length, "customer")} ordered in the last 12 months. ${newCustomers.toLocaleString("en-IN")} are new in the last 30 days and ${inGroupCount("returning").toLocaleString("en-IN")} have ordered two times or more.\n\n${inGroupCount("quiet").toLocaleString("en-IN")} have not ordered for 90 days. A small offer could bring some of them back.`,
      "/customers"),
    topic("delivery",
      onTime === null ? "No deliveries yet to measure" : `${Math.round(onTime * 100)}% of parcels arrived on time`,
      `${onTime === null ? "No orders from the last 30 days have been delivered yet." : `Of the delivered orders from the last 30 days, ${Math.round(onTime * 100)}% arrived within ${PROMISED_DELIVERY_DAYS} days.`} ${count(returned, "order")} came back and ${cancelled} were cancelled.`,
      "/orders"),
  ];

  const details = [
    `Shop: ${STORE_NAME}, a skin care brand in India. Now: ${formatDateTime(now)} India time.`,
    USING_SAMPLE_DATA && "IMPORTANT: these figures are invented sample data, because the real accounts are not connected yet.",
    ...topics.map((t) => t.text),
    `Sales by day, last 14 days: ${dailySeries(between(orders, today - 13 * DAY_MS, end), today - 13 * DAY_MS, end, salesTotal).map((d) => `${d.label} ${formatRupees(d.value)}`).join("; ")}`,
    `Sales by month: ${monthlySales(orders, now).map((m) => `${m.label} ${formatRupees(m.value)}`).join("; ")}`,
    `Products, last 30 days:\n${results.map((r) => `${r.product.name}: price ${formatRupees(r.product.price)}, ${r.units} sold (${r.previousUnits} in the 30 days before), ${r.product.stock === null ? "stock not counted" : `${r.product.stock} in stock`}${r.margin === null ? "" : `, ${Math.round(r.margin * 100)}% margin`}`).join("\n")}`,
    `Ads, last 30 days:\n${judged.map((r) => `${r.campaign.name} (${r.campaign.platform}): spent ${formatRupees(r.spend)}, sales ${formatRupees(r.sales)}, ${Math.round(r.orders)} orders, profit ${formatRupees(r.profit)}, ${r.verdict}`).join("\n")}`,
    `Instagram posts, last 30 days:\n${graded.map((p) => `${p.type} "${p.caption}": reach ${p.reach}, likes ${p.likes}, saves ${p.saves}, ${p.verdict}`).join("\n")}`,
    `Orders by state, last 30 days: ${ordersByState(last30).slice(0, 8).map((s) => `${s.name} ${s.count}`).join(", ")}`,
    `Payment, last 30 days: ${ordersByPayment(last30).map((p) => `${p.method} ${p.count}`).join(", ")}`,
  ].filter(Boolean).join("\n\n");

  return { topics, details };
}
