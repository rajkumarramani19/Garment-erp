"use client";

import { useState } from "react";
import clsx from "clsx";
import { interest, interactions, type JudgedPost, type Verdict } from "@/lib/store/instagram";
import { formatDateTime } from "@/lib/store/time";
import { Panel } from "./panel";

const MARKS: Record<Verdict, { icon: string; color: string }> = {
  "Working well": { icon: "▲", color: "var(--good)" },
  Average: { icon: "●", color: "var(--ink-2)" },
  "Not working": { icon: "▼", color: "var(--bad)" },
  "Too early": { icon: "◷", color: "var(--ink-2)" },
};
const PAGE = 10;
const FILTERS = ["All", "Working well", "Not working"] as const;

export function compared(times: number, what: string): string {
  const percent = Math.round((times - 1) * 100);
  if (Math.abs(percent) < 10) return `Usual ${what}`;
  return `${Math.abs(percent)}% ${percent > 0 ? "more" : "less"} ${what} than usual`;
}

export function InstagramPosts({ posts }: { posts: JudgedPost[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [limit, setLimit] = useState(PAGE);
  const matching = filter === "All" ? posts : posts.filter((p) => p.verdict === filter);
  const shown = matching.slice(0, limit);
  const count = (f: string) => (f === "All" ? posts.length : posts.filter((p) => p.verdict === f).length);

  return (
    <Panel title="Your posts" note="Each post is compared with your own usual post">
      <div className="mb-3 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setFilter(f); setLimit(PAGE); }} className={clsx("control", filter === f && "control-primary")}>
            {f} ({count(f)})
          </button>
        ))}
      </div>
      {!shown.length && <p className="muted py-4 text-sm">No posts here in this period.</p>}
      <ul>
        {shown.map((p) => (
          <li key={p.id} className="flex gap-3 border-t border-[var(--line)] py-4 sm:gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-[10px] object-cover sm:h-20 sm:w-20" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p className="text-sm font-medium">{p.caption}</p>
                <p className="whitespace-nowrap text-sm font-semibold" style={{ color: MARKS[p.verdict].color }}>
                  <span aria-hidden="true">{MARKS[p.verdict].icon}</span> {p.verdict}
                </p>
              </div>
              <p className="muted text-sm">{p.type} · {formatDateTime(p.postedAt)}</p>
              <p className="mt-1 text-sm">
                {p.verdict === "Too early"
                  ? "Posts are judged after 2 days."
                  : `${compared(p.reachVsUsual, "reach")}. ${compared(p.interestVsUsual, "interest")}.`}
              </p>
              <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {([["Reached", p.reach], ["Likes", p.likes], ["Comments", p.comments], ["Saves", p.saves], ["Shares", p.shares]] as const).map(([label, value]) => (
                  <div key={label} className="flex gap-1.5"><dt className="muted">{label}</dt><dd className="font-semibold">{value.toLocaleString("en-IN")}</dd></div>
                ))}
                <div className="flex gap-1.5" title={`${interactions(p)} reactions`}><dt className="muted">Interest</dt><dd className="font-semibold">{(interest(p) * 100).toFixed(1)}%</dd></div>
              </dl>
            </div>
          </li>
        ))}
      </ul>
      {matching.length > limit && (
        <button type="button" className="control w-full" onClick={() => setLimit(limit + PAGE)}>Show more posts</button>
      )}
    </Panel>
  );
}
