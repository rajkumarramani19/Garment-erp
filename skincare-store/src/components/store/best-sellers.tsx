"use client";

import { useState } from "react";
import clsx from "clsx";
import type { BestSeller } from "@/lib/store/metrics";
import { formatRupees } from "@/lib/store/format";
import { ProductImage } from "./product-image";
import { Panel } from "./panel";

export function BestSellers({ today, month }: { today: BestSeller[]; month: BestSeller[] }) {
  const [period, setPeriod] = useState<"today" | "month">("today");
  const items = period === "today" ? today : month;

  return (
    <Panel
      title="Best sellers"
      note="By units sold"
      aside={
        <div className="well flex p-1">
          {(["today", "month"] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={clsx("min-h-[36px] rounded-[9px] px-3 text-sm", period === p ? "panel font-semibold" : "muted")}
            >
              {p === "today" ? "Today" : "This month"}
            </button>
          ))}
        </div>
      }
    >
      {items.length === 0 ? (
        <p className="muted text-sm">No sales yet today.</p>
      ) : (
        <ol className="space-y-3">
          {items.map(({ product, units, sales }) => (
            <li key={product.id} className="flex items-center gap-3">
              <ProductImage product={product} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{product.name}</p>
                <p className="muted text-sm">{formatRupees(sales)}</p>
              </div>
              <p className="shrink-0 text-right text-sm"><span className="text-base font-semibold">{units}</span> sold</p>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
