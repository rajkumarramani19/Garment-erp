import type { NextRequest } from "next/server";
import { filterOrders, parseRange, rangeWindow } from "@/lib/store/metrics";
import { USING_SAMPLE_DATA, getStoreOrders } from "@/lib/store/source";
import { formatDateTime } from "@/lib/store/time";
import { STORE_ORDER_STATUSES } from "@/lib/store/types";

/** Quote a CSV cell, and stop spreadsheet apps from running customer-typed text as a formula. */
function cell(value: string | number): string {
  const s = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return `"${s.replace(/"/g, '""')}"`;
}

// Sign-in is enforced by src/middleware.ts, which covers this path.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const range = parseRange(params.get("range"));
  const status = STORE_ORDER_STATUSES.find((s) => s === params.get("status")) ?? "";
  const now = Date.now();
  const { from, to } = rangeWindow(range, now);
  const orders = filterOrders(await getStoreOrders(from, to, now), params.get("q") ?? "", status).reverse();

  const rows = [
    ["Order", "Date", "Customer", "City", "State", "Payment", "Status", "Total (INR)"],
    ...orders.map((o) => [o.number, formatDateTime(o.createdAt), o.customer, o.city, o.state, o.payment, o.status, o.total]),
  ];
  const name = `${USING_SAMPLE_DATA ? "sample-" : ""}orders-${range}.csv`;
  // the byte-order mark makes Excel read the file as UTF-8
  return new Response("\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
