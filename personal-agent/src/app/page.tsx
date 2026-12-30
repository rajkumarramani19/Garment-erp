import { signOut } from "./login/actions";
import { ErpLink } from "@/components/erp-link";
import { VoiceConsole } from "@/components/voice-console";
import { shipmentTiming, type Brief } from "@/lib/brief/build";
import { buildPlan, buildSpokenAnswers, type OrderFlow } from "@/lib/brief/flow";
import { loadBrief, loadOrderFlow } from "@/lib/brief/load";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const MAX_ORDERS_SHOWN = 8;

export default async function AgentPage() {
  const supabase = await createClient();
  let brief: Brief;
  let flows: OrderFlow[];
  try {
    [brief, flows] = await Promise.all([loadBrief(supabase), loadOrderFlow(supabase)]);
  } catch (err) {
    return (
      <main className="min-h-screen bg-[#050b14] p-8 text-cyan-50">
        <h1 className="text-xl font-semibold">My Agent</h1>
        <p className="mt-3 text-red-400">{err instanceof Error ? err.message : "Unknown error"}</p>
      </main>
    );
  }

  const plan = buildPlan(brief, flows);
  const answers = buildSpokenAnswers(brief, flows, plan);
  const behind = flows.filter((f) => f.lagReasons.length > 0).length;

  return (
    <main className="min-h-screen bg-[#050b14] bg-[radial-gradient(circle_at_50%_30%,#0b2a3f_0%,#050b14_60%)] p-4 text-cyan-50 lg:p-6">
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">My Agent</h1>
          <p className="text-sm text-cyan-200/70">{formatDate(brief.today)}</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="rounded border border-cyan-400/30 px-3 py-1.5 text-sm hover:bg-cyan-400/10">
            Sign out
          </button>
        </form>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_minmax(320px,400px)_1fr]">
        <Panel title="Today's plan" className="order-2 lg:order-1">
          {plan.length > 0 ? (
            <ol className="space-y-3">
              {plan.map((item, i) => (
                <li key={item.href + item.title} className="flex gap-3">
                  <span className="font-mono text-cyan-300">{i + 1}</span>
                  <div>
                    <ErpLink href={item.href} className="hover:underline">
                      {item.title}
                    </ErpLink>
                    <p className="text-sm text-cyan-200/70">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-cyan-200/70">Nothing needs you right now.</p>
          )}
        </Panel>

        <div className="order-1 lg:order-2">
          <VoiceConsole answers={answers} openOrders={flows.length} behind={behind} />
        </div>

        <div className="order-3 space-y-4">
          <Panel title="Shipments, next 7 days">
            {brief.shipments.length > 0 ? (
              <ul className="space-y-3">
                {brief.shipments.slice(0, 5).map((s) => (
                  <li key={s.orderId}>
                    <div className="flex justify-between gap-2 text-sm">
                      <ErpLink href={`/orders/${s.orderId}`} className="hover:underline">
                        {s.label}
                      </ErpLink>
                      <span className={s.daysLeft < 0 ? "text-red-400" : "text-cyan-200/70"}>
                        {shipmentTiming(s.daysLeft)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-cyan-200/70">
                      <Bar value={s.packedQty / s.orderQty} />
                      <span className="whitespace-nowrap">
                        {formatNumber(s.packedQty)}/{formatNumber(s.orderQty)} packed
                      </span>
                    </div>
                  </li>
                ))}
                {brief.shipments.length > 5 && (
                  <li className="text-sm text-cyan-200/70">+{brief.shipments.length - 5} more</li>
                )}
              </ul>
            ) : (
              <p className="text-cyan-200/70">No shipments due.</p>
            )}
          </Panel>

          <Panel title={`Production, ${formatDate(brief.yesterday)}`}>
            {brief.production.length > 0 ? (
              <ul className="space-y-1 text-sm">
                {brief.production.map((p) => (
                  <li key={p.stage} className="flex justify-between gap-2">
                    <span>{p.stage}</span>
                    <span className="text-cyan-200/70">
                      {formatNumber(p.done)} done, {formatNumber(p.rejected)} rejected
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-cyan-200/70">No entries recorded.</p>
            )}
          </Panel>

          <Panel title="Contractor earnings">
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-cyan-200/70">Last week</dt>
                <dd className="text-lg">{formatCurrency(brief.contractors.lastWeek)}</dd>
              </div>
              <div>
                <dt className="text-cyan-200/70">This week so far</dt>
                <dd className="text-lg">{formatCurrency(brief.contractors.thisWeek)}</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>

      <Panel title="Where every order stands" className="mt-4">
        {flows.length > 0 ? (
          <ul className="divide-y divide-cyan-400/10">
            {flows.slice(0, MAX_ORDERS_SHOWN).map((f) => (
              <li key={f.orderId} className="grid gap-2 py-3 lg:grid-cols-[1fr_1.4fr_1.6fr] lg:items-center lg:gap-6">
                <div>
                  <ErpLink href={`/orders/${f.orderId}`} className="font-medium hover:underline">
                    {f.label}
                  </ErpLink>
                  <span className="text-cyan-200/70"> · {f.customer}</span>
                  <p className={`text-sm ${f.lagReasons.length > 0 ? "text-red-400" : "text-emerald-300"}`}>
                    {f.lagReasons.length > 0 ? `Behind: ${f.lagReasons.join(", ")}` : "On track"}
                  </p>
                </div>
                <div
                  className="flex gap-1"
                  role="img"
                  aria-label={f.stages
                    .map((s) => `${s.stage} ${s.progress === null ? "no entries" : `${Math.round(s.progress * 100)}%`}`)
                    .join(", ")}
                >
                  {f.stages.map((s) => (
                    <div
                      key={s.stage}
                      className="flex-1"
                      title={`${s.stage}: ${s.progress === null ? "no entries" : `${Math.round(s.progress * 100)}%`}`}
                    >
                      <Bar value={s.progress ?? 0} />
                      <span
                        className={`mt-1 block text-[11px] leading-tight ${
                          s.stage === f.current ? "text-amber-300" : "text-cyan-200/60"
                        }`}
                      >
                        {SHORT_STAGE[s.stage] ?? s.stage}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-sm">
                  <span className="text-amber-300">Next: </span>
                  {f.nextStep}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-cyan-200/70">No open orders.</p>
        )}
        {flows.length > MAX_ORDERS_SHOWN && (
          <ErpLink href="/orders" className="mt-2 inline-block text-sm text-cyan-300 hover:underline">
            +{flows.length - MAX_ORDERS_SHOWN} more orders
          </ErpLink>
        )}
      </Panel>
    </main>
  );
}

const SHORT_STAGE: Record<string, string> = {
  Cutting: "Cut",
  "Sticker & Cut QC": "Cut QC",
  Printing: "Print",
  "Production Line": "Line",
  "In-line Checking": "In-line",
  "Final Checking (AQL)": "Final",
  Ironing: "Iron",
  Packing: "Pack",
};

function Panel({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-lg border border-cyan-400/20 bg-cyan-950/20 p-4 ${className}`}>
      <h2 className="mb-3 text-sm font-medium text-cyan-300">{title}</h2>
      {children}
    </section>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-cyan-400/15">
      <div className="h-full rounded-full bg-cyan-400" style={{ width: `${Math.min(value, 1) * 100}%` }} />
    </div>
  );
}
