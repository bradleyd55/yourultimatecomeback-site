import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import { parseFeed } from "../functions/api/episodes.js";

const xml = `<rss><channel><title>Your Ultimate Comeback</title>
<item><title><![CDATA[EP 154: Stop Stressing &amp; Why Less Is More]]></title><link>https://www.buzzsprout.com/1449706/episodes/1</link>
<pubDate>Tue, 22 Dec 2026 08:00:00 -0800</pubDate><enclosure url="https://www.buzzsprout.com/1449706/1.mp3?a=1&amp;b=2" type="audio/mpeg"/>
<itunes:summary><![CDATA[<p>Can the pressure to be healthy backfire? We talk about it.</p>]]></itunes:summary></item>
<item><title>EP 153: Jason Geis</title><link>https://x/2</link><pubDate>Tue, 15 Dec 2026 08:00:00 -0800</pubDate><description>Short.</description></item>
</channel></rss>`;

test("parses episodes", () => {
  const e = parseFeed(xml);
  assert.equal(e.length, 2);
  assert.equal(e[0].title, "EP 154: Stop Stressing & Why Less Is More");
  assert.equal(e[0].audio, "https://www.buzzsprout.com/1449706/1.mp3?a=1&b=2");
  assert.equal(e[0].date, "Dec 22, 2026");
  assert.match(e[0].summary, /^Can the pressure/);
  assert.equal(e[1].summary, "Short.");
});

test("strips promo lines and builds a link from the audio", () => {
  const x = `<item><title>EP 9: Test</title><enclosure url="https://www.buzzsprout.com/1/9-test.mp3" type="audio/mpeg"/><description><![CDATA[🎁 Free 7-Day Meal Plan: https://ikariamethod.com/start 💪 The Ikaria Method Membership: https://ikariamethod.com Can the pressure to be healthy backfire? We dig in.]]></description></item>`;
  const [e] = parseFeed("<rss>" + x + "</rss>");
  assert.equal(e.link, "https://www.buzzsprout.com/1/9-test");
  assert.match(e.summary, /^Can the pressure/);
});

test("page has the key links", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const s of ["podcasts.apple.com/us/podcast/id1539460928", "braddavidson.com/comeback", "theweightroom.us/week", "ikariamethod.com", "braddavidsontraining.com/blueprint", "application/ld+json"]) assert.ok(html.includes(s), s);
  assert.ok(!/peptide/i.test(html), "no peptide marketing");
});
