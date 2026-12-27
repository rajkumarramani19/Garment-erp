"use client";

import { useState } from "react";
import clsx from "clsx";
import type { JudgedStory, StoryVerdict } from "@/lib/store/stories";
import { formatDateTime } from "@/lib/store/time";
import { compared } from "./instagram-posts";
import { Panel } from "./panel";

const PAGE = 5;
const MARKS: Record<StoryVerdict, { icon: string; color: string }> = {
  "Running now": { icon: "◉", color: "var(--accent)" },
  "Working well": { icon: "▲", color: "var(--good)" },
  Average: { icon: "●", color: "var(--ink-2)" },
  "Not working": { icon: "▼", color: "var(--bad)" },
};
const FILTERS = ["All", "Running now", "Working well", "Not working"] as const;
const number = (value: number) => value.toLocaleString("en-IN");
const percent = (share: number) => `${Math.round(share * 100)}%`;

function reason(s: JudgedStory): string {
  if (s.verdict === "Running now") return `${s.hoursLeft} ${s.hoursLeft === 1 ? "hour" : "hours"} left. Judged when it ends.`;
  return `${compared(s.reachVsUsual, "reach")}. ${percent(s.kept)} kept watching, usually ${percent(s.usualKept)}.`;
}

export function InstagramStories({ stories }: { stories: JudgedStory[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [limit, setLimit] = useState(PAGE);
  const matching = filter === "All" ? stories : stories.filter((s) => s.verdict === filter);
  const count = (f: string) => (f === "All" ? stories.length : stories.filter((s) => s.verdict === f).length);
  const reach = stories.reduce((total, s) => total + s.reach, 0);
  const views = stories.reduce((total, s) => total + s.views, 0);
  const left = stories.reduce((total, s) => total + s.left, 0);
  const totals = [
    ["Stories", number(stories.length)],
    ["Average people reached", stories.length ? number(Math.round(reach / stories.length)) : "–"],
    ["Kept watching", views ? percent(1 - left / views) : "–"],
    ["Replies", number(stories.reduce((total, s) => total + s.replies, 0))],
  ];

  return (
    <Panel title="Your stories" note="Each story runs for 24 hours, then is compared with your usual story">
      <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {totals.map(([label, value]) => (
          <div key={label} className="well p-3"><dt className="muted text-sm">{label}</dt><dd data-count className="text-xl font-semibold">{value}</dd></div>
        ))}
      </dl>
      <div className="mb-3 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setFilter(f); setLimit(PAGE); }} className={clsx("control", filter === f && "control-primary")}>
            {f} ({count(f)})
          </button>
        ))}
      </div>
      {!matching.length && <p className="muted py-4 text-sm">No stories here in this period.</p>}
      <ul>
        {matching.slice(0, limit).map((s) => (
          <li key={s.id} data-story className="flex gap-3 border-t border-[var(--line)] py-4 sm:gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.imageUrl} alt="" className="h-24 w-14 shrink-0 rounded-[10px] object-cover" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p className="text-sm font-medium">{s.title}</p>
                <p className="whitespace-nowrap text-sm font-semibold" style={{ color: MARKS[s.verdict].color }}>
                  <span aria-hidden="true">{MARKS[s.verdict].icon}</span> {s.verdict}
                </p>
              </div>
              <p className="muted text-sm">{formatDateTime(s.postedAt)}</p>
              <p className="mt-1 text-sm">{reason(s)}</p>
              <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                {([["People", s.reach], ["Views", s.views], ["Left", s.left], ["Replies", s.replies], ["Shares", s.shares], ["Profile visits", s.profileVisits], ["New followers", s.follows]] as const).map(([label, value]) => (
                  <div key={label} className="flex gap-1.5"><dt className="muted">{label}</dt><dd className="font-semibold">{number(value)}</dd></div>
                ))}
              </dl>
            </div>
          </li>
        ))}
      </ul>
      {matching.length > limit && (
        <button type="button" className="control w-full" onClick={() => setLimit(limit + PAGE)}>Show more stories</button>
      )}
    </Panel>
  );
}
