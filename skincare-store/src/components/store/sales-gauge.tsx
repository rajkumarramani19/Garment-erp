"use client";

import Link from "next/link";
import { formatRupees } from "@/lib/store/format";
import { goalStore } from "@/lib/store/settings";
import { Panel } from "./panel";

const R = 84;
const point = (share: number, r: number) => [110 - r * Math.cos(Math.PI * share), 108 - r * Math.sin(Math.PI * share)] as const;
function arc(share: number) {
  const [x, y] = point(share, R);
  return `M${110 - R} 108A${R} ${R} 0 0 1 ${x} ${y}`;
}

/** Sales so far this month against the goal, or against last month's total when no goal is set. */
export function SalesGauge({ sales, lastMonth, elapsed }: { sales: number; lastMonth: number; elapsed: number }) {
  const { goal } = goalStore.use();
  const target = goal || lastMonth;
  const share = target > 0 ? sales / target : 0;
  const filled = Math.min(1, share);
  const pace = elapsed > 0 ? sales / elapsed : 0;
  const [x, y] = point(filled, R);
  const percent = Math.round(share * 100);
  const basis = goal ? "your goal" : "last month's total";

  return (
    <Panel title="Sales performance" note={`This month against ${basis}`} className="deep flex flex-col">
      <svg viewBox="0 0 220 122" className="mx-auto w-full max-w-[290px]" role="img" aria-label={`${percent}% of ${basis}`}>
        {Array.from({ length: 25 }, (_, i) => {
          const [x1, y1] = point(i / 24, 97);
          const [x2, y2] = point(i / 24, i % 6 ? 101 : 105);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink-2)" strokeWidth="1.5" strokeLinecap="round" />;
        })}
        <path d={arc(1)} fill="none" stroke="var(--well)" strokeWidth="15" strokeLinecap="round" />
        {filled > 0 && <path data-grow="draw" d={arc(filled)} fill="none" stroke="var(--tile-1)" strokeWidth="15" strokeLinecap="round" />}
        <circle data-grow="turn" data-from={-180 * filled} style={{ transformBox: "view-box", transformOrigin: "110px 108px" }} cx={x} cy={y} r="9" fill="var(--deep)" stroke="var(--ink)" strokeWidth="4" />
        <text data-count x="110" y="94" textAnchor="middle" fill="var(--ink)" fontSize="34" fontWeight="600">{`${percent}%`}</text>
        <text x="110" y="112" textAnchor="middle" fill="var(--ink-2)" fontSize="11">of {formatRupees(target)}</text>
      </svg>
      <p className="mt-4 font-semibold">{pace >= target ? "Ahead of plan" : "Behind plan"}</p>
      <p className="muted text-sm">At this pace the month ends at about {formatRupees(pace)}.</p>
      <Link href="/settings?tab=store" className="mt-auto pt-3 text-sm font-semibold underline underline-offset-4">{goal ? "Change your goal" : "Set your own goal"}</Link>
    </Panel>
  );
}
