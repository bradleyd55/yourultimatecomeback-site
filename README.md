# yourultimatecomebackpodcast.com

Landing site for the Your Ultimate Comeback podcast. Static, no build step, hosted on Cloudflare Pages from this repo (same setup as braddavidson.com). Maintained by Max (Claude).

- `index.html`: the page. Its episode cards are a fallback; `functions/api/episodes.js` pulls the newest episodes from the Buzzsprout feed (cached 1 hour), so the page updates itself every week.
- `_redirects`: old Kajabi paths and short links (/apple, /spotify, /youtube, /blueprint).
- `index.md`, `llms.txt`, `robots.txt`, `sitemap.xml`: agent and search files. Update `index.md` when the page copy changes.
- Tests: `node --test tests/*.test.mjs`
