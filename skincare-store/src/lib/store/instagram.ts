import { DAY_MS } from "./time";

export const POST_TYPES = ["Reel", "Carousel", "Photo"] as const;
export type PostType = (typeof POST_TYPES)[number];

export interface InstagramPost {
  id: string;
  postedAt: number;
  type: PostType;
  caption: string;
  imageUrl: string;
  reach: number;
  likes: number;
  comments: number;
  saves: number;
  shares: number;
}

export interface FollowerDay {
  day: number;
  total: number;
  gained: number;
}

export type Verdict = "Working well" | "Average" | "Not working" | "Too early";

export interface JudgedPost extends InstagramPost {
  verdict: Verdict;
  /** Multiples of this account's usual post: 1 means typical */
  reachVsUsual: number;
  interestVsUsual: number;
}

export const interactions = (p: InstagramPost) => p.likes + p.comments + p.saves + p.shares;
export const interest = (p: InstagramPost) => (p.reach ? interactions(p) / p.reach : 0);

/** A post needs two days to collect views before it is judged. */
const SETTLE_MS = 2 * DAY_MS;

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2 || 0;
}

/**
 * Compares each post with the account's own typical post, half on how many
 * people it reached and half on the share of them who reacted.
 */
export function judgePosts(posts: InstagramPost[], now: number): JudgedPost[] {
  const settled = posts.filter((p) => now - p.postedAt >= SETTLE_MS);
  const usualReach = median(settled.map((p) => p.reach));
  const usualInterest = median(settled.map(interest));
  return posts.map((p) => {
    const reachVsUsual = usualReach ? p.reach / usualReach : 1;
    const interestVsUsual = usualInterest ? interest(p) / usualInterest : 1;
    const score = (reachVsUsual + interestVsUsual) / 2;
    const verdict: Verdict =
      now - p.postedAt < SETTLE_MS ? "Too early" : score >= 1.25 ? "Working well" : score <= 0.8 ? "Not working" : "Average";
    return { ...p, reachVsUsual, interestVsUsual, verdict };
  });
}

export function reachByType(posts: InstagramPost[]) {
  return POST_TYPES.map((type) => {
    const list = posts.filter((p) => p.type === type);
    return { type, posts: list.length, reach: list.length ? Math.round(list.reduce((s, p) => s + p.reach, 0) / list.length) : 0 };
  }).sort((a, b) => b.reach - a.reach);
}
