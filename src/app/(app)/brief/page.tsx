import Link from "next/link";
import {
  LOOKAHEAD_DAYS,
  formatBriefText,
  shipmentTiming,
  type Brief,
  type BriefMilestoneItem,
} from "@/lib/brief/build";
import { loadBrief } from "@/lib/brief/load";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function BriefPage() {
  const supabase = await createClient();
  let brief: Brief;
  try {
    brief = await loadBrief(supabase);
  } catch (err) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold">Daily brief</h1>
        <p className="text-sm text-red-600">{err instanceof Error ? err.message : "Unknown error"}</p>
      </div>
    );
  }

  const shareUrl = `https://wa.me/?text=${encodeURIComponent(formatBriefText(brief))}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Daily brief</h1>
          <p className="text-sm text-slate-500">{formatDate(brief.today)}</p>
        </div>
        <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary">
          Share on WhatsApp
        </a>
      </div>

      <section className="card">
        <h2 className="mb-3 font-medium">Do first</h2>
        {brief.priorities.length > 0 ? (
          <ol className="list-decimal space-y-2 pl-5">
            {brief.priorities.map((p) => (
              <li key={p.href + p.text}>
                <Link href={p.href} className="text-brand-700 hover:underline">
                  {p.text}
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-slate-500">Nothing urgent today.</p>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card">
          <p className="text-sm text-slate-500">Pending approvals</p>
          <p className="mt-1 text-2xl font-semibold">
            <Link href="/approvals" className="hover:underline">
              {formatNumber(brief.pendingApprovals.count)}
            </Link>
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Contractors earned last week</p>
          <p className="mt-1 text-2xl font-semibold">{formatCurrency(brief.contractors.lastWeek)}</p>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Contractors earned this week so far</p>
          <p className="mt-1 text-2xl font-semibold">{formatCurrency(brief.contractors.thisWeek)}</p>
        </div>
      </div>
      {brief.contractors.missingRates.length > 0 && (
        <p className="text-sm text-amber-600">
          Contractor totals are too low: no rate set for {brief.contractors.missingRates.join(", ")}.{" "}
          <Link href="/contractors" className="underline">
            Set rates
          </Link>
        </p>
      )}

      <section className="space-y-2">
        <h2 className="font-medium">Shipments: overdue or in the next {LOOKAHEAD_DAYS} days</h2>
        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Ship date</th>
                <th>Timing</th>
                <th>Packed</th>
              </tr>
            </thead>
            <tbody>
              {brief.shipments.map((s) => (
                <tr key={s.orderId}>
                  <td>
                    <Link href={`/orders/${s.orderId}`} className="text-brand-700 hover:underline">
                      {s.label}
                    </Link>
                  </td>
                  <td>{s.customer}</td>
                  <td>{formatDate(s.shipDate)}</td>
                  <td className={s.daysLeft < 0 ? "font-medium text-red-600" : undefined}>
                    {shipmentTiming(s.daysLeft)}
                  </td>
                  <td>
                    {formatNumber(s.packedQty)} / {formatNumber(s.orderQty)}
                  </td>
                </tr>
              ))}
              {brief.shipments.length === 0 && <EmptyRow colSpan={5} text="No shipments due." />}
            </tbody>
          </table>
        </div>
      </section>

      <MilestoneTable title="Late milestones" items={brief.lateMilestones} empty="Nothing is late." showLate />
      <MilestoneTable
        title={`Milestones due in the next ${LOOKAHEAD_DAYS} days`}
        items={brief.upcomingMilestones}
        empty="No milestones due."
      />

      <section className="space-y-2">
        <h2 className="font-medium">Production on {formatDate(brief.yesterday)}</h2>
        <div className="card overflow-x-auto p-0">
          <table className="table-base">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Done</th>
                <th>Rejected</th>
                <th>Rework</th>
              </tr>
            </thead>
            <tbody>
              {brief.production.map((p) => (
                <tr key={p.stage}>
                  <td>{p.stage}</td>
                  <td>{formatNumber(p.done)}</td>
                  <td>{formatNumber(p.rejected)}</td>
                  <td>{formatNumber(p.rework)}</td>
                </tr>
              ))}
              {brief.production.length === 0 && <EmptyRow colSpan={4} text="No entries recorded." />}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function MilestoneTable({
  title,
  items,
  empty,
  showLate = false,
}: {
  title: string;
  items: BriefMilestoneItem[];
  empty: string;
  showLate?: boolean;
}) {
  return (
    <section className="space-y-2">
      <h2 className="font-medium">{title}</h2>
      <div className="card overflow-x-auto p-0">
        <table className="table-base">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Milestone</th>
              <th>Planned</th>
              {showLate && <th>Days late</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((m) => (
              <tr key={`${m.orderId}-${m.milestone}`}>
                <td>
                  <Link href={`/orders/${m.orderId}/tna`} className="text-brand-700 hover:underline">
                    {m.label}
                  </Link>
                </td>
                <td>{m.customer}</td>
                <td>{m.milestone}</td>
                <td>{formatDate(m.plannedDate)}</td>
                {showLate && <td className="font-medium text-red-600">{m.daysLate}</td>}
              </tr>
            ))}
            {items.length === 0 && <EmptyRow colSpan={showLate ? 5 : 4} text={empty} />}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="py-6 text-center text-slate-400">
        {text}
      </td>
    </tr>
  );
}
