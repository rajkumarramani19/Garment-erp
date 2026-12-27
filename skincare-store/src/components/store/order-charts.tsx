"use client";

import { useState } from "react";
import { PROMISED_DELIVERY_DAYS } from "@/lib/store/config";
import { formatHour } from "@/lib/store/format";
import type { PaymentMethod, StoreOrderStatus } from "@/lib/store/types";

const DAY_PARTS = [
  { label: "Night", color: "var(--s1)" },
  { label: "Morning", color: "var(--s2)" },
  { label: "Afternoon", color: "var(--s3)" },
  { label: "Evening", color: "var(--s4)" },
];

function polar(radius: number, turn: number): [number, number] {
  const angle = turn * 2 * Math.PI - Math.PI / 2;
  // fixed precision keeps server and browser markup identical
  return [+(120 + radius * Math.cos(angle)).toFixed(2), +(120 + radius * Math.sin(angle)).toFixed(2)];
}

export function OrderClock({ hours }: { hours: number[] }) {
  const max = Math.max(...hours, 1);
  const peak = hours.indexOf(Math.max(...hours));
  const [picked, setPicked] = useState<number | null>(null);
  const shown = picked ?? peak;

  return (
    <div>
      <svg viewBox="0 0 240 240" className="mx-auto w-full max-w-[260px]" role="group" aria-label="Orders by hour of day" onPointerLeave={() => setPicked(null)}>
        {hours.map((count, h) => {
          const turn = (h + 0.5) / 24;
          const [x1, y1] = polar(52, turn);
          const [x2, y2] = polar(54 + (count / max) * 42, turn);
          const [hx, hy] = polar(98, turn);
          return (
            <g
              key={h}
              tabIndex={0}
              role="img"
              aria-label={`${formatHour(h)}: ${count} orders`}
              onPointerEnter={() => setPicked(h)}
              onFocus={() => setPicked(h)}
              onBlur={() => setPicked(null)}
              style={{ outline: "none" }}
            >
              <line x1={x1} y1={y1} x2={hx} y2={hy} stroke="transparent" strokeWidth="16" />
              <line data-grow="draw" x1={x1} y1={y1} x2={x2} y2={y2} stroke={DAY_PARTS[Math.floor(h / 6)].color} strokeWidth={h === shown ? 10 : 7} strokeLinecap="round" />
            </g>
          );
        })}
        {[0, 6, 12, 18].map((h) => {
          const [x, y] = polar(110, h / 24);
          return <text key={h} x={x} y={y + 4} textAnchor="middle" className="tick">{h === 0 ? "12a" : h === 12 ? "12p" : h === 6 ? "6a" : "6p"}</text>;
        })}
        <text x="120" y="107" textAnchor="middle" className="tick">{picked === null ? "Busiest hour" : "At"}</text>
        <text x="120" y="127" textAnchor="middle" fontSize="19" fontWeight="600" fill="var(--ink)">{formatHour(shown)}</text>
        <text x="120" y="143" textAnchor="middle" className="tick">{hours[shown].toLocaleString("en-IN")} orders</text>
      </svg>
      <ul className="muted mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        {DAY_PARTS.map((p) => (
          <li key={p.label} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />{p.label}</li>
        ))}
      </ul>
    </div>
  );
}

const PAYMENT_COLORS: Record<PaymentMethod, string> = {
  UPI: "var(--s1)",
  "Cash on delivery": "var(--s2)",
  Cards: "var(--s3)",
  Wallets: "var(--s4)",
};

export function PaymentRings({ data }: { data: { method: PaymentMethod; count: number }[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0) || 1;
  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <svg viewBox="0 0 140 140" className="w-36 shrink-0 -rotate-90" aria-hidden="true">
        {data.map((d, i) => {
          const r = 62 - i * 14;
          const length = 2 * Math.PI * r;
          return (
            <g key={d.method} fill="none" strokeWidth="8">
              <circle cx="70" cy="70" r={r} stroke="var(--line)" />
              <circle cx="70" cy="70" r={r} data-grow="draw" stroke={PAYMENT_COLORS[d.method]} strokeDasharray={`${((d.count / total) * length).toFixed(2)} ${length.toFixed(2)}`} />
            </g>
          );
        })}
      </svg>
      <ul className="min-w-[180px] flex-1 space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.method} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PAYMENT_COLORS[d.method] }} />
            {d.method}
            <strong data-count className="ml-auto">{`${Math.round((d.count / total) * 100)}%`}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DeliveryColumns({ data }: { data: { days: number; count: number }[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  if (!total) return <p className="muted text-sm">Nothing has been delivered in this period yet.</p>;
  const max = Math.max(...data.map((d) => d.count));
  return (
    <div>
      <div className="flex items-end gap-2">
        {data.map((d) => {
          const share = Math.round((d.count / total) * 100);
          const late = d.days > PROMISED_DELIVERY_DAYS;
          return (
            <div key={d.days} className="flex flex-1 flex-col items-center gap-1 text-xs">
              <span data-count className="font-semibold">{`${share}%`}</span>
              <div className="flex h-32 w-full items-end justify-center">
                <div data-grow="y" className="w-full max-w-[24px] rounded-t" style={{ height: `${Math.max((d.count / max) * 100, 1)}%`, background: late ? "var(--s8)" : "var(--s6)" }} />
              </div>
              <span className="muted">{d.days === 7 ? "7+" : d.days}</span>
            </div>
          );
        })}
      </div>
      <ul className="muted mt-3 flex gap-4 text-xs">
        <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--s6)" }} />On time</li>
        <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: "var(--s8)" }} />Late</li>
      </ul>
    </div>
  );
}

export const STATUS_COLORS: Record<StoreOrderStatus, string> = {
  Delivered: "var(--s6)",
  "In transit": "var(--s1)",
  Packed: "var(--s3)",
  New: "var(--s4)",
  Returned: "var(--s7)",
  Cancelled: "var(--s8)",
};

export function StatusDot({ status }: { status: StoreOrderStatus }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[status] }} />
      {status}
    </span>
  );
}

export function StatusBar({ data }: { data: { status: StoreOrderStatus; count: number }[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0) || 1;
  return (
    <div>
      <div data-grow="wipe" className="flex h-4 gap-0.5" aria-hidden="true">
        {data.filter((d) => d.count > 0).map((d) => (
          <div key={d.status} className="min-w-[3px] rounded" style={{ flexGrow: d.count, flexBasis: 0, background: STATUS_COLORS[d.status] }} />
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
        {data.map((d) => (
          <div key={d.status}>
            <dt className="muted"><StatusDot status={d.status} /></dt>
            <dd><strong data-count className="text-lg">{d.count.toLocaleString("en-IN")}</strong> <span className="muted">{((d.count / total) * 100).toFixed(1)}%</span></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
