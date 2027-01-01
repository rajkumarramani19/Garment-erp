// Headlines from public news feeds. Each subject tries its feeds in order and uses the first that answers.
const google = (q) => `https://news.google.com/rss/search?q=${encodeURIComponent(`(${q}) -share -stock -shares when:3d`)}&hl=en-IN&gl=IN&ceid=IN:en`;
const bing = (q) => `https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=en-in`;
const SUBJECTS = {
  trade: [google('"cotton price" OR "cotton prices" OR "cotton yarn" OR "textile exports" OR "garment exports" OR "apparel exports"'), bing("textile garment exports cotton price")],
  ideas: [google('"textile innovation" OR "textile technology" OR "garment technology" OR "textile recycling" OR "recycled fabric"'), bing("textile innovation technology")],
  world: ["https://feeds.bbci.co.uk/news/world/rss.xml", google("world news")],
};
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const text = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&(#x?[\da-f]+|\w+);/gi, (m, c) => {
  if (c[0] !== "#") return NAMED[c] ?? m;
  const n = /^#x/i.test(c) ? parseInt(c.slice(2), 16) : +c.slice(1);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
}).replace(/\s+/g, " ").trim();

export function parse(xml, keep = 5) {
  const seen = new Set(), out = [];
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const tag = (n) => text(item.match(new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)</${n}>`, "i"))?.[1] || "");
    const from = tag("source") || tag("News:Source"), link = tag("link"), at = Date.parse(tag("pubDate"));
    let title = tag("title");
    if (from && title.endsWith(` - ${from}`)) title = title.slice(0, -from.length - 3);
    if (!title || !link.startsWith("https://") && !link.startsWith("http://") || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    out.push({ title, link, from: from || new URL(link).host.replace(/^www\./, ""), at: at || 0 });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, keep);
}

export async function readNews(fetcher = fetch) {
  const one = async (feeds) => {
    for (const url of feeds) {
      try {
        const r = await fetcher(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; news reader)" }, signal: AbortSignal.timeout(8000), cf: { cacheTtl: 900, cacheEverything: true } });
        const list = r.ok ? parse(await r.text()) : [];
        if (list.length) return list;
        console.error("news", new URL(url).host, r.status);
      } catch (e) { console.error("news", new URL(url).host, e); }
    }
    return [];
  };
  const keys = Object.keys(SUBJECTS), lists = await Promise.all(keys.map((k) => one(SUBJECTS[k])));
  return Object.fromEntries(keys.map((k, i) => [k, lists[i]]));
}
