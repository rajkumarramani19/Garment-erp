import Link from "next/link";
import clsx from "clsx";
import { KpiTile } from "@/components/store/kpi-tile";
import { OrdersTable } from "@/components/store/orders-table";
import { PageHeader, Panel } from "@/components/store/panel";
import {
  CUSTOMER_GROUPS, CUSTOMER_SORTS, GROUP_NOTES, NEW_DAYS, findCustomers, inGroup, parseKey, summariseCustomers, type CustomerGroup,
} from "@/lib/store/customers";
import { formatRupees } from "@/lib/store/format";
import { percentChange, rangeWindow } from "@/lib/store/metrics";
import { getStoreOrders } from "@/lib/store/source";
import { DAY_MS, formatDay } from "@/lib/store/time";

const PAGE_SIZE = 20;
const ORDERS_SHOWN = 5;
type Params = Record<string, string | string[] | undefined>;
const text = (value: Params[string]) => (typeof value === "string" ? value : "");

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const group = parseKey(CUSTOMER_GROUPS, params.group, "all");
  const sort = parseKey(CUSTOMER_SORTS, params.sort, "spent");
  const query = text(params.q);

  const now = Date.now();
  const { from, to } = rangeWindow("12m", now);
  const customers = summariseCustomers(await getStoreOrders(from, to, now));

  const fresh = customers.filter((c) => inGroup(c, "new", now)).length;
  const freshBefore = customers.filter((c) => inGroup(c, "new", now - NEW_DAYS * DAY_MS) && !inGroup(c, "new", now)).length;
  const returning = customers.filter((c) => inGroup(c, "returning", now)).length;
  const spent = customers.reduce((sum, c) => sum + c.spent, 0);

  const matches = findCustomers(customers, group, query, sort, now);
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(text(params.page))) || 1));

  function link(changes: { group?: CustomerGroup; page?: number }) {
    const next = new URLSearchParams({ group: changes.group ?? group, sort });
    if (query) next.set("q", query);
    if (changes.page) next.set("page", String(changes.page));
    return `/customers?${next}#customers`;
  }

  return (
    <>
      <PageHeader title="Customers" note="Who buys, who comes back and who has gone quiet" />

      <div className="tiles grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile label="Customers" value={customers.length.toLocaleString("en-IN")} versus="in the last 12 months" />
        <KpiTile label="New customers" value={fresh.toLocaleString("en-IN")} change={percentChange(fresh, freshBefore)} versus={`vs ${NEW_DAYS} days before`} />
        <KpiTile label="Came back" value={customers.length ? `${Math.round((returning / customers.length) * 100)}%` : "–"} versus="ordered two times or more" />
        <KpiTile label="Spent per customer" value={formatRupees(customers.length ? spent / customers.length : 0)} versus="average over 12 months" />
      </div>

      <div id="customers" className="mt-4 scroll-mt-4">
        <Panel title={`${matches.length.toLocaleString("en-IN")} ${matches.length === 1 ? "customer" : "customers"}`} note={GROUP_NOTES[group]}>
          <nav aria-label="Customer group" className="mb-3 flex flex-wrap gap-2">
            {(Object.keys(CUSTOMER_GROUPS) as CustomerGroup[]).map((key) => (
              <Link key={key} href={link({ group: key })} aria-current={key === group ? "true" : undefined} className={clsx("control", key === group && "control-primary")}>{CUSTOMER_GROUPS[key]}</Link>
            ))}
          </nav>
          <form action="/customers#customers" className="mb-4 flex flex-wrap gap-2">
            <input type="hidden" name="group" value={group} />
            <input key={`q-${query}`} name="q" defaultValue={query} placeholder="Name, city or phone" aria-label="Search customers" className="control w-full min-w-0 !justify-start !text-base sm:w-72" />
            <select key={`s-${sort}`} name="sort" defaultValue={sort} aria-label="Sort by" className="control">
              {Object.entries(CUSTOMER_SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <button type="submit" className="control">Search</button>
          </form>

          {!matches.length && <p className="muted py-6 text-center text-sm">No customers match.</p>}
          <ul>
            {matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((c) => (
              <li key={c.id} className="border-t border-[var(--line)]">
                <details>
                  <summary className="customer">
                    <span className="well hidden h-10 w-10 shrink-0 place-items-center !rounded-full text-xs font-semibold sm:grid" aria-hidden="true">{c.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold">{c.name}</span>
                      <span className="muted">{c.city} · last order {formatDay(c.last)}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm">
                      <span className="block font-semibold">{formatRupees(c.spent)}</span>
                      <span className="muted">{c.orders.length} {c.orders.length === 1 ? "order" : "orders"}</span>
                    </span>
                  </summary>
                  <div className="well mb-3 p-3 sm:p-4">
                    <p className="mb-2 text-sm"><span className="muted">Phone</span> {c.phone} <span className="muted">· State</span> {c.state}</p>
                    <OrdersTable orders={c.orders.slice(0, ORDERS_SHOWN)} />
                    {c.orders.length > ORDERS_SHOWN && <p className="muted mt-2 text-sm">Showing the latest {ORDERS_SHOWN} of {c.orders.length} orders.</p>}
                  </div>
                </details>
              </li>
            ))}
          </ul>

          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between gap-2 text-sm">
              {page > 1 ? <Link className="control" href={link({ page: page - 1 })}>Previous</Link> : <span />}
              <span className="muted">Page {page} of {pages}</span>
              {page < pages ? <Link className="control" href={link({ page: page + 1 })}>Next</Link> : <span />}
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
