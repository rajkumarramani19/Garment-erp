"use client";

import { useState } from "react";
import { STORE_NAME } from "@/lib/store/config";
import { shippingStore } from "@/lib/store/settings";
import { PageHeader, Panel } from "./panel";
import { ShippingLabel, type LabelOrder } from "./shipping-label";

// Kept outside the component so typed values survive moving between pages. Lost on reload.
const typed: { courier: string | null; tracking: Record<string, string> } = { courier: null, tracking: {} };

const orderNumber = (text: string) => Number(text.replace(/\D/g, ""));

export function ShippingDesk({ orders }: { orders: LabelOrder[] }) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(orders.slice(0, 1).map((o) => o.id)));
  const settings = shippingStore.use();
  const [typedCourier, setCourier] = useState(typed.courier);
  const courier = typedCourier ?? settings.courier;
  const [tracking, setTracking] = useState(typed.tracking);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [copied, setCopied] = useState("");
  const trackUrl = courier.trim().toLowerCase() === settings.courier.toLowerCase() ? settings.trackUrl : "";
  const chosen = orders.filter((o) => selected.has(o.id));

  function toggle(id: string) {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  }

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(done);
    } catch {
      setCopied("Could not copy. Press and hold the tracking ID to copy it.");
    }
  }

  function customerMessage(order: LabelOrder, id: string) {
    const via = courier.trim() ? ` with ${courier.trim()}` : "";
    const link = trackUrl ? `\nTrack it here: ${trackUrl}` : "";
    return `Hi ${order.customer}, your ${STORE_NAME} order ${order.number} has been shipped${via}.\nTracking ID: ${id}${link}`;
  }

  function selectRange() {
    const a = orderNumber(first);
    const b = orderNumber(last) || a;
    if (!a) return;
    const [low, high] = [Math.min(a, b), Math.max(a, b)];
    setSelected(new Set(orders.filter((o) => orderNumber(o.number) >= low && orderNumber(o.number) <= high).map((o) => o.id)));
  }

  return (
    <>
      <style>{"@page { size: 4in 6in; margin: 0; }"}</style>
      <div className="no-print">
        <PageHeader title="Shipping" note="Add tracking IDs and print your labels">
          <button type="button" className="control control-primary" disabled={!chosen.length} style={chosen.length ? undefined : { opacity: 0.5 }} onClick={() => window.print()}>
            Print {chosen.length} {chosen.length === 1 ? "label" : "labels"}
          </button>
        </PageHeader>

        <Panel title="Orders to ship" note={`${orders.length} new or packed orders, oldest first`}>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="w-full text-sm font-medium sm:w-56">
              Courier
              <input id="courier" className="control mt-1 w-full !justify-start !text-base" value={courier} placeholder="Courier name" onChange={(e) => { typed.courier = e.target.value; setCourier(e.target.value); }} />
            </label>
            <label className="min-w-0 flex-1 text-sm font-medium sm:max-w-[130px]">
              From order
              <input id="first" inputMode="numeric" className="control mt-1 w-full !justify-start !text-base" value={first} placeholder={orders[0]?.number} onChange={(e) => setFirst(e.target.value)} />
            </label>
            <label className="min-w-0 flex-1 text-sm font-medium sm:max-w-[130px]">
              To order
              <input id="last" inputMode="numeric" className="control mt-1 w-full !justify-start !text-base" value={last} placeholder={orders.at(-1)?.number} onChange={(e) => setLast(e.target.value)} />
            </label>
            <button type="button" className="control" onClick={selectRange}>Select</button>
          </div>
          <div className="mb-3 flex gap-2">
            <button type="button" className="control" onClick={() => setSelected(new Set(orders.map((o) => o.id)))}>Select all</button>
            <button type="button" className="control" onClick={() => setSelected(new Set())}>Clear</button>
          </div>

          {orders.length === 0 && <p className="muted text-sm">Nothing is waiting to be shipped.</p>}
          <ul className="-mx-1 max-h-[520px] overflow-y-auto px-1">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--line)] py-3">
                <label className="flex min-w-0 flex-1 basis-60 cursor-pointer items-start gap-3">
                  <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]" checked={selected.has(o.id)} onChange={() => toggle(o.id)} />
                  <span className="min-w-0 text-sm">
                    <span className="block"><strong>{o.number}</strong> {o.customer}, {o.city}</span>
                    <span className="muted block">{o.items}</span>
                    <span className="muted block">{o.status} · {o.payment}</span>
                  </span>
                </label>
                <input
                  aria-label={`Tracking ID for ${o.number}`}
                  placeholder="Tracking ID"
                  autoCapitalize="characters"
                  className="control w-full !justify-start !text-base sm:w-52"
                  value={tracking[o.id] ?? ""}
                  onChange={(e) => { typed.tracking = { ...typed.tracking, [o.id]: e.target.value }; setTracking(typed.tracking); }}
                />
                {tracking[o.id]?.trim() && (
                  <div className="flex w-full flex-wrap gap-2 sm:justify-end">
                    {trackUrl && (
                      <a className="control" href={trackUrl} target="_blank" rel="noopener noreferrer" onClick={() => void copy(tracking[o.id].trim(), `Tracking ID for ${o.number} copied. Paste it on the ${settings.courier} page.`)}>
                        Track parcel
                      </a>
                    )}
                    <button type="button" className="control" onClick={() => void copy(customerMessage(o, tracking[o.id].trim()), `Message for ${o.number} copied. Paste it in WhatsApp or SMS.`)}>
                      Copy customer message
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p role="status" className="mt-3 text-sm font-medium empty:hidden">{copied}</p>
          <p className="muted mt-3 text-sm">Tracking IDs are not saved yet. They clear when you reload the page.</p>
        </Panel>

        <h2 className="mb-3 mt-6 font-semibold">Label preview</h2>
        {!chosen.length && <p className="muted text-sm">Tick an order to see its label.</p>}
      </div>

      <div className="label-list flex flex-wrap gap-5 overflow-x-auto pb-4 print:overflow-visible print:pb-0">
        {chosen.map((o) => (
          <ShippingLabel key={o.id} order={o} courier={courier.trim()} sender={settings.sender} heading={settings.heading} tracking={(tracking[o.id] ?? "").trim()} />
        ))}
      </div>
    </>
  );
}
