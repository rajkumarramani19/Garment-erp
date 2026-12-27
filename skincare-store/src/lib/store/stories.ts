import type { Verdict } from "./instagram";
import { median } from "./instagram";
import { DAY_MS } from "./time";

export interface InstagramStory {
  id: string;
  postedAt: number;
  title: string;
  imageUrl: string;
  /** Different people who saw it */
  reach: number;
  /** Times it was shown, repeats included */
  views: number;
  /** Times someone closed it or swiped to another account */
  left: number;
  replies: number;
  shares: number;
  profileVisits: number;
  follows: number;
}

export type StoryVerdict = Exclude<Verdict, "Too early"> | "Running now";

export interface JudgedStory extends InstagramStory {
  verdict: StoryVerdict;
  reachVsUsual: number;
  /** Share of views where the person kept watching, 0 to 1 */
  kept: number;
  usualKept: number;
  hoursLeft: number;
}

export const keptWatching = (s: InstagramStory) => (s.views ? 1 - s.left / s.views : 0);

/** Compares finished stories with the usual one: half reach, half how few people left. */
export function judgeStories(stories: InstagramStory[], now: number): JudgedStory[] {
  const finished = stories.filter((s) => now - s.postedAt >= DAY_MS);
  const usualReach = median(finished.map((s) => s.reach));
  const usualKept = median(finished.map(keptWatching));
  return stories.map((s) => {
    const kept = keptWatching(s);
    const reachVsUsual = usualReach ? s.reach / usualReach : 1;
    const stayed = Math.min(2, (1 - usualKept) / Math.max(0.001, 1 - kept));
    const score = (reachVsUsual + (finished.length ? stayed : 1)) / 2;
    const running = now - s.postedAt < DAY_MS;
    const verdict: StoryVerdict = running ? "Running now" : score >= 1.2 ? "Working well" : score <= 0.85 ? "Not working" : "Average";
    return { ...s, verdict, reachVsUsual, kept, usualKept, hoursLeft: running ? Math.ceil((s.postedAt + DAY_MS - now) / 3_600_000) : 0 };
  });
}
