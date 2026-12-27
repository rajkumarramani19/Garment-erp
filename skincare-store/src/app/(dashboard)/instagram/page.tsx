import Link from "next/link";
import clsx from "clsx";
import { InstagramPosts } from "@/components/store/instagram-posts";
import { InstagramStories } from "@/components/store/instagram-stories";
import { KpiTile } from "@/components/store/kpi-tile";
import { PageHeader, Panel } from "@/components/store/panel";
import { FollowersChart } from "@/components/store/sales-charts";
import { interactions, judgePosts, reachByType, type InstagramPost } from "@/lib/store/instagram";
import { RANGES, condense, parseRange, percentChange, rangeWindow } from "@/lib/store/metrics";
import { getFollowers, getInstagramPosts, getStories } from "@/lib/store/source";
import { judgeStories } from "@/lib/store/stories";
import { formatDay } from "@/lib/store/time";

const PERIODS = ["7d", "30d", "90d"] as const;
const sum = (list: InstagramPost[], pick: (p: InstagramPost) => number) => list.reduce((total, p) => total + pick(p), 0);

export default async function InstagramPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const asked = parseRange((await searchParams).range);
  const range = asked === "12m" ? "90d" : asked;
  const now = Date.now();
  const { from, to, prevFrom, prevTo } = rangeWindow(range, now);
  // "usual" is always judged on the last 90 days, whatever period is on screen
  const usualFrom = rangeWindow("90d", now).from;
  const earliest = Math.min(usualFrom, prevFrom);

  const [allPosts, followers, earlierFollowers, allStories] = await Promise.all([
    getInstagramPosts(earliest, to, now),
    getFollowers(from, to),
    getFollowers(prevFrom, prevTo),
    getStories(usualFrom, to, now),
  ]);
  const judged = judgePosts(allPosts.filter((p) => p.postedAt >= usualFrom), now);
  const posts = judged.filter((p) => p.postedAt >= from);
  const stories = judgeStories(allStories, now).filter((s) => s.postedAt >= from).reverse();
  const previous = allPosts.filter((p) => p.postedAt >= prevFrom && p.postedAt < prevTo);

  const gained = followers.reduce((total, d) => total + d.gained, 0);
  const gainedBefore = earlierFollowers.reduce((total, d) => total + d.gained, 0);
  const reach = sum(posts, (p) => p.reach);
  const reachBefore = sum(previous, (p) => p.reach);
  const interest = reach ? (sum(posts, interactions) / reach) * 100 : 0;
  const interestBefore = reachBefore ? (sum(previous, interactions) / reachBefore) * 100 : 0;
  const types = reachByType(posts);
  const topReach = types[0]?.reach || 1;
  const best = [...posts].filter((p) => p.verdict === "Working well").sort((a, b) => b.reachVsUsual + b.interestVsUsual - a.reachVsUsual - a.interestVsUsual)[0];

  return (
    <>
      <PageHeader title="Instagram" note="How your followers, stories and posts are doing">
        <nav aria-label="Period" className="flex flex-wrap gap-2">
          {PERIODS.map((key) => (
            <Link key={key} href={`/instagram?range=${key}`} aria-current={key === range ? "true" : undefined} className={clsx("control", key === range && "control-primary")}>
              {RANGES[key].label.replace("Last ", "")}
            </Link>
          ))}
        </nav>
      </PageHeader>

      <div className="tiles grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile label="Followers" value={(followers.at(-1)?.total ?? 0).toLocaleString("en-IN")} versus="total today" trend={condense(followers.map((d) => d.total))} />
        <KpiTile label="New followers" value={`${gained >= 0 ? "+" : "−"}${Math.abs(gained).toLocaleString("en-IN")}`} change={percentChange(gained, gainedBefore)} versus="vs period before" trend={condense(followers.map((d) => d.gained))} color="var(--s3)" />
        <KpiTile label="Total post reach" value={reach.toLocaleString("en-IN")} change={percentChange(reach, reachBefore)} versus={`from ${posts.length} posts`} />
        <KpiTile label="Interest" value={`${interest.toFixed(1)}%`} change={reachBefore ? interest - interestBefore : null} unit=" pts" versus="of reach reacted" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel title="Followers" note={RANGES[range].label} className="xl:col-span-2">
          <FollowersChart data={followers.map((d) => ({ label: formatDay(d.day), total: d.total, gained: d.gained }))} />
        </Panel>
        <Panel title="What works best" note="Average reach by type of post">
          <ul className="space-y-4">
            {types.map((t) => (
              <li key={t.type} className="text-sm">
                <div className="mb-1 flex justify-between gap-2">
                  <span>{t.type} <span className="muted">({t.posts} {t.posts === 1 ? "post" : "posts"})</span></span>
                  <strong>{t.posts ? t.reach.toLocaleString("en-IN") : "–"}</strong>
                </div>
                <div className="well h-2 overflow-hidden">
                  <div data-grow="x" className="h-full rounded-r" style={{ width: `${(t.reach / topReach) * 100}%`, background: "var(--s1)" }} />
                </div>
              </li>
            ))}
          </ul>
          {best && (
            <div className="well mt-5 flex items-center gap-3 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={best.imageUrl} alt="" className="h-14 w-14 rounded-[10px] object-cover" />
              <p className="min-w-0 text-sm"><span className="muted block">Best post</span><span className="font-medium">{best.caption}</span></p>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-4"><InstagramStories stories={stories} /></div>
      <div className="mt-4"><InstagramPosts posts={posts.reverse()} /></div>
    </>
  );
}
