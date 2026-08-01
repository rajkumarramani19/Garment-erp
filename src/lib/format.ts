export function formatCurrency(value: number | null | undefined): string {
  const n = value ?? 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatNumber(value: number | null | undefined, decimals = 0): string {
  const n = value ?? 0;
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value + (value.length === 10 ? "T00:00:00" : ""));
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function requiredFabricQty(
  consumptionPerPiece: number,
  orderQty: number,
  wastagePercent: number
): number {
  return consumptionPerPiece * orderQty * (1 + wastagePercent / 100);
}

export function requiredTrimQty(consumptionPerPiece: number, orderQty: number): number {
  return consumptionPerPiece * orderQty;
}

export type MilestoneStatus = "done" | "late" | "on track" | "pending";

export function milestoneStatus(
  plannedDate: string | null,
  actualDate: string | null,
  today: Date = new Date()
): MilestoneStatus {
  if (actualDate) {
    if (plannedDate && actualDate > plannedDate) return "late";
    return "done";
  }
  if (plannedDate) {
    const todayStr = today.toISOString().slice(0, 10);
    return plannedDate < todayStr ? "late" : "on track";
  }
  return "pending";
}
