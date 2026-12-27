import type { FollowerDay, InstagramPost, PostType } from "./instagram";
import type { InstagramStory } from "./stories";
import { FIRST_DAY, SAMPLE_PRODUCTS, pick, random } from "./sample-data";
import { DAY_MS, dayIndex, dayStart } from "./time";

/** Invented posts and follower counts, stable from one reload to the next. */
const IDEAS: [caption: string, productId: string, type: PostType, pull: number][] = [
  ["How to use Hair Growth Serum in 3 steps", "p3", "Reel", 1.7],
  ["Sunscreen Gel: no white cast test", "p2", "Reel", 1.9],
  ["Morning routine with Vitamin C Face Wash", "p1", "Carousel", 1.1],
  ["Kumkumadi Face Moisturiser close-up", "p4", "Photo", 0.6],
  ["Weekend offer on Keratin Shampoo", "p7", "Photo", 0.45],
  ["What is inside our Rice Brightening Serum", "p5", "Carousel", 1.2],
  ["Oiling routine with Nourishing Hair Oil", "p8", "Reel", 1.3],
  ["Brightening Serum 5-in-1, now in packs of 3", "p6", "Photo", 0.6],
  ["Packing your orders in Tirupur", "p2", "Reel", 1.5],
  ["Your questions about hair fall, answered", "p3", "Carousel", 1.0],
];
const HOURS = [9, 12, 18, 20, 21];

export function sampleInstagramPosts(from: number, to: number, now: number): InstagramPost[] {
  const posts: InstagramPost[] = [];
  for (let day = dayIndex(from); day <= dayIndex(to - 1); day++) {
    const rnd = random(day + 424_243);
    if (rnd() > 0.55) continue;
    const [caption, productId, type, pull] = IDEAS[Math.floor(rnd() * IDEAS.length)];
    const postedAt = dayStart(day) + HOURS[pick([1, 1, 2, 3, 2], rnd())] * 3_600_000;
    if (postedAt < from || postedAt >= Math.min(to, now)) continue;
    const seen = 1 - Math.exp(-(now - postedAt) / DAY_MS / 1.2);
    const reach = Math.round(3200 * pull * (0.6 + rnd() * 0.8) * seen);
    const share = (low: number, high: number) => Math.round(reach * (low + rnd() * (high - low)) * (0.7 + pull * 0.3));
    posts.push({
      id: `ig-${day}`, postedAt, type, caption, imageUrl: SAMPLE_PRODUCTS.find((p) => p.id === productId)?.imageUrl ?? "/logo.png", reach,
      likes: share(0.03, 0.07), comments: share(0.002, 0.007), saves: share(0.004, 0.018), shares: share(0.003, 0.014),
    });
  }
  return posts;
}

export function sampleFollowers(from: number, to: number): FollowerDay[] {
  const days: FollowerDay[] = [];
  let total = 3150;
  for (let day = FIRST_DAY; day <= dayIndex(to - 1); day++) {
    const rnd = random(day + 777_777);
    const gained = Math.round(-4 + rnd() * 24 + (rnd() < 0.08 ? 35 : 0));
    total += gained;
    if (day >= dayIndex(from)) days.push({ day: dayStart(day), total, gained });
  }
  return days;
}

const STORY_IDEAS: [title: string, productId: string, pull: number, leaving: number][] = [
  ["Today's orders being packed", "p2", 1.3, 0.08],
  ["Customer review: Hair Growth Serum", "p3", 1.2, 0.1],
  ["Poll: gel or cream sunscreen?", "p2", 1.4, 0.07],
  ["Offer ends tonight", "p7", 0.7, 0.24],
  ["New post, go and see it", "p5", 0.6, 0.27],
  ["Morning face wash routine", "p1", 1, 0.13],
  ["Ask us anything about hair fall", "p8", 1.1, 0.11],
  ["Kumkumadi Moisturiser back in stock", "p4", 0.9, 0.16],
];

export function sampleStories(from: number, to: number, now: number): InstagramStory[] {
  const stories: InstagramStory[] = [];
  for (let day = dayIndex(from); day <= dayIndex(to - 1); day++) {
    const rnd = random(day + 919_191);
    const count = pick([2, 4, 3], rnd());
    for (let n = 0; n < count; n++) {
      const [title, productId, pull, leaving] = STORY_IDEAS[Math.floor(rnd() * STORY_IDEAS.length)];
      const postedAt = dayStart(day) + (9 + n * 5 + Math.floor(rnd() * 3)) * 3_600_000;
      const seen = Math.min(1, Math.max(0, (now - postedAt) / DAY_MS)) ** 0.5;
      const reach = Math.round(900 * pull * (0.75 + rnd() * 0.5) * seen);
      const views = Math.round(reach * (1.05 + rnd() * 0.2));
      const some = (rate: number) => Math.round(reach * rate * (0.5 + rnd()));
      const story = {
        id: `story-${day}-${n}`, postedAt, title, imageUrl: SAMPLE_PRODUCTS.find((p) => p.id === productId)?.imageUrl ?? "/logo.png",
        reach, views, left: Math.round(views * leaving * (0.7 + rnd() * 0.6)),
        replies: some(0.008 * pull), shares: some(0.005 * pull), profileVisits: some(0.02 * pull), follows: some(0.003 * pull),
      };
      if (postedAt >= from && postedAt < Math.min(to, now)) stories.push(story);
    }
  }
  return stories;
}
