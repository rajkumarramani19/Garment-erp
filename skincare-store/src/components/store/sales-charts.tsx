"use client";

import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compactRupees, formatRupees } from "@/lib/store/format";

const axis = { tick: { fontSize: 11, fill: "var(--ink-2)" }, tickLine: false, axisLine: false } as const;
const tooltip = {
  contentStyle: { background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 14, fontSize: 13 },
  labelStyle: { color: "var(--ink-2)" },
  itemStyle: { color: "var(--ink)" },
  formatter: (value: number) => formatRupees(value),
};

export function SalesTrendChart({ data }: { data: { label: string; current: number; previous: number }[] }) {
  return (
    <>
      <ul className="muted mb-2 flex flex-wrap gap-4 text-sm">
        <li className="flex items-center gap-2"><span className="h-0.5 w-4" style={{ background: "var(--s1)" }} /> Last 30 days</li>
        <li className="flex items-center gap-2"><span className="h-0.5 w-4" style={{ background: "var(--ink-2)" }} /> 30 days before</li>
      </ul>
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
          <XAxis dataKey="label" minTickGap={28} {...axis} />
          <YAxis width={48} tickFormatter={compactRupees} {...axis} />
          <Tooltip {...tooltip} />
          <Line name="30 days before" dataKey="previous" stroke="var(--ink-2)" strokeOpacity={0.6} strokeWidth={2} dot={false} isAnimationActive={false} />
          <Area name="Last 30 days" dataKey="current" stroke="var(--s1)" strokeWidth={2} fill="var(--s1)" fillOpacity={0.1} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </>
  );
}

export function AdsChart({ data }: { data: { label: string; spend: number; sales: number }[] }) {
  return (
    <>
      <ul className="muted mb-2 flex flex-wrap gap-4 text-sm">
        <li className="flex items-center gap-2"><span className="h-0.5 w-4" style={{ background: "var(--s1)" }} /> Sales from ads</li>
        <li className="flex items-center gap-2"><span className="h-0.5 w-4" style={{ background: "var(--s2)" }} /> Ad spend</li>
      </ul>
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
          <XAxis dataKey="label" minTickGap={28} {...axis} />
          <YAxis width={48} tickFormatter={compactRupees} {...axis} />
          <Tooltip {...tooltip} />
          <Area name="Sales from ads" dataKey="sales" stroke="var(--s1)" strokeWidth={2} fill="var(--s1)" fillOpacity={0.1} isAnimationActive={false} />
          <Line name="Ad spend" dataKey="spend" stroke="var(--s2)" strokeWidth={2} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </>
  );
}

export function MonthlySalesChart({ data }: { data: { label: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
        <XAxis dataKey="label" minTickGap={8} {...axis} />
        <YAxis width={48} tickFormatter={compactRupees} {...axis} />
        <defs>
          <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill="var(--hatch)" opacity="0.35" />
            <rect width="2.5" height="7" fill="var(--hatch)" />
          </pattern>
        </defs>
        <Tooltip cursor={{ fill: "var(--well)", radius: 12 }} {...tooltip} />
        <Bar name="Sales" dataKey="value" maxBarSize={28} radius={14} activeBar={{ fill: "var(--s1)" }} isAnimationActive={false}>
          {data.map((d, i) => <Cell key={d.label} fill={i === data.length - 1 ? "var(--s1)" : "url(#hatch)"} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FollowersChart({ data }: { data: { label: string; total: number; gained: number }[] }) {
  const count = (value: number) => value.toLocaleString("en-IN");
  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
        <XAxis dataKey="label" minTickGap={28} {...axis} />
        <YAxis width={56} domain={["auto", "auto"]} allowDecimals={false} tickFormatter={count} {...axis} />
        <Tooltip
          {...tooltip}
          formatter={(value: number, _name, item) => {
            const gained = (item.payload as { gained: number }).gained;
            return [`${count(value)} (${gained >= 0 ? "+" : "−"}${Math.abs(gained)} that day)`, "Followers"];
          }}
        />
        <Line name="Followers" dataKey="total" stroke="var(--s1)" strokeWidth={2} dot={false} isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
