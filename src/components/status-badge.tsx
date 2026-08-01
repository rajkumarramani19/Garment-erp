import clsx from "clsx";

const COLOR_MAP: Record<string, string> = {
  Booked: "bg-slate-100 text-slate-700",
  "In production": "bg-amber-100 text-amber-700",
  Shipped: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-emerald-100 text-emerald-700",
  late: "bg-red-100 text-red-700",
  "on track": "bg-emerald-100 text-emerald-700",
  done: "bg-emerald-100 text-emerald-700",
};

export function StatusBadge({ value }: { value: string }) {
  return <span className={clsx("badge", COLOR_MAP[value] ?? "bg-slate-100 text-slate-700")}>{value}</span>;
}
