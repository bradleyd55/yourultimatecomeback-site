// Run: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequest, prefersMarkdown, markdownPath, notFoundMarkdown, AGENT_LINKS } from '../functions/_middleware.js';

// A fake Pages environment: ASSETS serves `files`, next() mimics Pages static serving
// (known file -> 200, redirect rule -> 302, unknown path -> 404.html with status 404).
const files = {
  '/index.html': ['<!doctype html><title>Home</title>', 'text/html; charset=utf-8'],
  '/index.md': ['# Your Ultimate Comeback Podcast\n\nHome page in Markdown.\n', 'text/markdown'],
  '/about/index.html': ['<!doctype html><title>About</title>', 'text/html; charset=utf-8'],
  '/about/index.md': ['# About the Show\n', 'text/markdown'],
  '/404.html': ['<!doctype html><title>Page not found</title>', 'text/html; charset=utf-8'],
  '/assets/img/cover.jpg': ['jpg', 'image/jpeg'],
  '/llms.txt': ['# Your Ultimate Comeback Podcast\n', 'text/plain'],
};
const redirects = { '/apple': 'https://podcasts.apple.com/us/podcast/id1539460928' };
function serve(pathname) {
  if (redirects[pathname]) return new Response(null, { status: 302, headers: { Location: redirects[pathname] } });
  let p = pathname;
  if (p.endsWith('/')) p += 'index.html';
  const f = files[p];
  if (f) return new Response(f[0], { status: 200, headers: { 'Content-Type': f[1] } });
  const nf = files['/404.html'];
  return new Response(nf[0], { status: 404, headers: { 'Content-Type': nf[1] } });
}
const env = { ASSETS: { fetch: async u => serve(new URL(u).pathname) } };
async function call(path, accept, method = 'GET', nextImpl) {
  const request = new Request('https://www.yourultimatecomebackpodcast.com' + path, { method, headers: accept ? { Accept: accept } : {} });
  return onRequest({ request, env, next: nextImpl || (async () => serve(new URL(request.url).pathname)) });
}

test('prefersMarkdown ranks by q-value and order', () => {
  assert.equal(prefersMarkdown('text/markdown'), true);
  assert.equal(prefersMarkdown('text/markdown, text/html;q=0.9'), true);
  assert.equal(prefersMarkdown('text/html, text/markdown;q=0.5'), false);
  assert.equal(prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'), false);
  assert.equal(prefersMarkdown('text/markdown;q=0'), false);
  assert.equal(prefersMarkdown('*/*'), false);
  assert.equal(prefersMarkdown(null), false);
});

test('markdownPath maps pages and ignores assets', () => {
  assert.equal(markdownPath('/'), '/index.md');
  assert.equal(markdownPath('/index.html'), '/index.md');
  assert.equal(markdownPath('/about'), '/about/index.md');
  assert.equal(markdownPath('/about/'), '/about/index.md');
  assert.equal(markdownPath('/assets/img/cover.jpg'), null);
});

test('homepage returns Markdown for Accept: text/markdown', async () => {
  const r = await call('/', 'text/markdown');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /^text\/markdown/);
  assert.match(r.headers.get('Vary'), /Accept/);
  assert.match(await r.text(), /^# Your Ultimate Comeback Podcast/);
});

test('homepage still returns HTML for browsers, with Vary: Accept and agent links', async () => {
  const r = await call('/', 'text/html');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /^text\/html/);
  assert.match(r.headers.get('Vary'), /Accept/);
  assert.match(await r.text(), /<title>Home/);
  assert.equal(r.headers.get('Link'), AGENT_LINKS);
});

test('trust page without trailing slash returns its Markdown', async () => {
  const r = await call('/about', 'text/markdown');
  assert.equal(r.status, 200);
  assert.equal(await r.text(), '# About the Show\n');
});

test('HEAD with Markdown accept has headers and no body', async () => {
  const r = await call('/', 'text/markdown', 'HEAD');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /^text\/markdown/);
  assert.equal(await r.text(), '');
});

test('unknown path is a real 404 with a Markdown body for agents', async () => {
  const r = await call('/some-path-that-does-not-exist', 'text/markdown');
  assert.equal(r.status, 404);
  assert.match(r.headers.get('Content-Type'), /^text\/markdown/);
  assert.match(r.headers.get('Vary'), /Accept/);
  const body = await r.text();
  assert.ok(body.length >= 20);
  assert.match(body, /llms\.txt/);
  assert.match(body, /sitemap\.xml/);
  assert.match(body, /some-path-that-does-not-exist/);
});

test('unknown path is a real 404 with the HTML page for browsers', async () => {
  const r = await call('/some-path-that-does-not-exist', 'text/html');
  assert.equal(r.status, 404);
  assert.match(r.headers.get('Content-Type'), /^text\/html/);
  assert.match(await r.text(), /Page not found/);
});

test('redirect short links still redirect, even for Markdown agents', async () => {
  for (const accept of ['text/html', 'text/markdown']) {
    const r = await call('/apple', accept);
    assert.equal(r.status, 302, accept);
    assert.match(r.headers.get('Location'), /podcasts\.apple\.com/);
  }
});

test('episodes API passes through untouched', async () => {
  const json = JSON.stringify({ episodes: [] });
  const r = await call('/api/episodes?v=2', 'text/markdown', 'GET',
    async () => new Response(json, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /^application\/json/);
  assert.equal(await r.text(), json);
});

test('assets are untouched', async () => {
  const r = await call('/assets/img/cover.jpg', 'text/markdown');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('Content-Type'), 'image/jpeg');
  assert.equal(r.headers.get('Vary'), null);
});

test('direct .md URLs are served as text/markdown', async () => {
  const r = await call('/index.md', '*/*');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('Content-Type'), /^text\/markdown/);
});

test('repo-only folders are not served', async () => {
  for (const p of ['/tools/build_trust_pages.py', '/tests/middleware.test.mjs', '/functions/_middleware.js', '/package.json']) {
    const r = await call(p, 'text/html');
    assert.equal(r.status, 404, p);
  }
});

test('404 Markdown names this site, not another', () => {
  const md = notFoundMarkdown('/x');
  assert.match(md, /yourultimatecomebackpodcast\.com/);
  assert.doesNotMatch(md, /theweightroom|legitfit/i);
});
