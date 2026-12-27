// Latest episodes from the Buzzsprout feed, as JSON. Cached at the edge for an hour.
const FEED = "https://feeds.buzzsprout.com/1449706.rss";

const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#8217;/g, "'")
  .replace(/\s+/g, " ").trim();

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decode(m[1]) : "";
};

// Drop promo lines (links, emoji-led CTAs) so the card shows what the episode is about.
const clean = (s) => s
  .replace(/[^.?!:\p{Extended_Pictographic}]*:\s*https?:\/\/\S+/gu, " ")
  .split(/\p{Extended_Pictographic}\uFE0F?/u)
  .map((part) => part.replace(/https?:\/\/\S+/g, "").trim())
  .filter((part, i, all) => part && !/:\s*$/.test(part) && !(all.length > 1 && part.length < 60 && /^[A-Z][^.?!]*$/.test(part)))
  .join(" ")
  .replace(/\s+/g, " ")
  .trim();

const short = (s, n = 150) => {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "));
  return end > 60 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…";
};

export function parseFeed(xml, limit = 7) {
  const items = xml.split(/<item[\s>]/i).slice(1, limit + 1);
  return items.map((it) => {
    const enc = it.match(/<enclosure[^>]*url="([^"]+)"/i);
    const pub = tag(it, "pubDate");
    const d = pub ? new Date(pub) : null;
    return {
      title: tag(it, "title"),
      link: tag(it, "link") || (enc ? enc[1].replace(/&amp;/g, "&").replace(/\.mp3(\?.*)?$/, "") : ""),
      audio: enc ? enc[1].replace(/&amp;/g, "&") : "",
      summary: short(clean(tag(it, "itunes:summary") || tag(it, "description"))),
      date: d && !isNaN(d) ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" }) : "",
    };
  }).filter((e) => e.title);
}

export async function onRequestGet({ request }) {
  const cache = caches.default;
  const key = new Request(new URL("/api/episodes?v=2", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const r = await fetch(FEED, { cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!r.ok) throw new Error("feed " + r.status);
    const episodes = parseFeed(await r.text());
    const res = new Response(JSON.stringify({ episodes }), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
    await cache.put(key, res.clone());
    return res;
  } catch (e) {
    return new Response(JSON.stringify({ episodes: [], error: "feed unavailable" }), {
      status: 502, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }
}
