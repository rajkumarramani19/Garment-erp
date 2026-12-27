function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((v, i) => [4 + (i / (values.length - 1)) * 88, 30 - ((v - min) / span) * 24]);
  const [endX, endY] = points[points.length - 1];
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 100 36" data-grow="wipe" className="h-9 w-24 shrink-0" aria-hidden="true">
      <polygon points={`4,34 ${line} ${endX},34`} fill={color} opacity="0.1" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={endX} cy={endY} r="4" fill={color} stroke="var(--panel)" strokeWidth="2" />
    </svg>
  );
}

export function KpiTile({
  label,
  value,
  change,
  unit = "%",
  lowerIsBetter = false,
  versus,
  trend,
  color = "var(--s1)",
}: {
  label: string;
  value: string;
  /** Signed change against the comparison period; null when there is nothing to compare with. */
  change?: number | null;
  unit?: string;
  /** For costs: a rise is shown as bad news. */
  lowerIsBetter?: boolean;
  versus: string;
  trend?: number[];
  color?: string;
}) {
  const rounded = change == null ? null : Math.round(change * 10) / 10;
  const bad = rounded !== null && (lowerIsBetter ? rounded > 0 : rounded < 0);
  return (
    <div className="panel flex min-w-0 flex-col p-4 sm:p-5">
      <p className="muted text-sm font-semibold">{label}</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-2">
        <p data-count className="text-2xl font-semibold tracking-tight sm:text-[28px]">{value}</p>
        {trend && <Sparkline values={trend} color={color} />}
      </div>
      <p className="muted mt-auto pt-2 text-xs leading-6">
        {rounded !== null && (
          <span className="chip" style={{ color: bad ? "var(--bad)" : "var(--good)", background: bad ? "var(--chip-bad)" : "var(--chip-good)" }}>
            {rounded > 0 ? "▲ " : rounded < 0 ? "▼ " : ""}
            {Math.abs(rounded)}
            {unit}
          </span>
        )}{" "}
        {versus}
      </p>
    </div>
  );
}
