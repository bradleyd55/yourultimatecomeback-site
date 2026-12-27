// Run: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const text = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('homepage headings never skip a level', () => {
  const html = read('index.html').replace(/<script[\s\S]*?<\/script>/gi, '');
  const levels = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  assert.equal(levels[0], 1, 'first heading is the H1');
  assert.equal(levels.filter((l) => l === 1).length, 1, 'exactly one H1');
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, `h${levels[i - 1]} -> h${levels[i]}`);
});

test('homepage has the latest episode title the episode script fills in', () => {
  assert.match(read('index.html'), /<h2 id="latest-title">/);
});

test('Person JSON-LD has description, jobTitle, sameAs and worksFor', () => {
  const html = read('index.html');
  const json = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const people = json['@graph'].filter((n) => n['@type'] === 'Person');
  assert.equal(people.length, 2);
  for (const p of people) {
    assert.ok(p.description && p.description.length > 40, p.name);
    assert.ok(p.jobTitle, p.name);
    assert.ok(Array.isArray(p.sameAs) && p.sameAs.length, p.name);
  }
  assert.ok(people.find((p) => p.name === 'Brad Davidson').worksFor);
  const series = json['@graph'].find((n) => n['@type'] === 'PodcastSeries');
  for (const a of series.author) assert.ok(people.some((p) => p['@id'] === a['@id']), 'author points to a Person');
});

for (const slug of ['about', 'contact', 'privacy']) {
  test(`/${slug}/ has real content and a Markdown copy`, () => {
    const html = read(`${slug}/index.html`);
    const main = text(html.match(/<main>([\s\S]*)<\/main>/)[1]);
    assert.ok(main.length >= 500, `${slug}: ${main.length} chars`);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.yourultimatecomebackpodcast\\.com/${slug}/">`));
    const md = read(`${slug}/index.md`);
    assert.match(md, /^# /);
    assert.ok(md.length >= 500);
    assert.ok(!/peptide/i.test(html + md), 'no peptide marketing');
  });
}

test('trust pages are up to date with tools/build_trust_pages.py', () => {
  execFileSync('python3', [new URL('../tools/build_trust_pages.py', import.meta.url).pathname, '--check']);
});

test('homepage footer, sitemap and llms.txt link the trust pages', () => {
  const html = read('index.html'), sitemap = read('sitemap.xml'), llms = read('llms.txt');
  for (const slug of ['about', 'contact', 'privacy']) {
    assert.ok(html.includes(`href="/${slug}/"`), slug);
    assert.ok(sitemap.includes(`https://www.yourultimatecomebackpodcast.com/${slug}/`), slug);
    assert.ok(llms.includes(`https://www.yourultimatecomebackpodcast.com/${slug}/index.md`), slug);
  }
});
