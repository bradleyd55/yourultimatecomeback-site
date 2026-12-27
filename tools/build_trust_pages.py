#!/usr/bin/env python3
"""Build the About, Contact and Privacy pages (HTML + Markdown copy).

The site has no build step on Cloudflare Pages, so run this by hand after
editing the copy below and commit the output:

    python3 tools/build_trust_pages.py          # write the files
    python3 tools/build_trust_pages.py --check  # exit 1 if any file is stale

Each page is written to <slug>/index.html and <slug>/index.md. The middleware
(functions/_middleware.js) serves the .md copy when a request sends
Accept: text/markdown.
"""
import html
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://www.yourultimatecomebackpodcast.com"
APPLE = "https://podcasts.apple.com/us/podcast/id1539460928"

# Copy uses a tiny Markdown subset: paragraphs, "- " lists, **bold** and [text](url).
PAGES = {
    "about": {
        "title": "About the Show",
        "meta": "About Your Ultimate Comeback, the weekly podcast for busy people over 40 who want their energy and strength back, hosted by Brad Davidson and Raquel Perry.",
        "kicker": "About",
        "sections": [
            (None, [
                "Your Ultimate Comeback is a weekly health podcast for busy people over 40 who want their energy and strength back. It's hosted by performance coach Brad Davidson and fitness instructor Raquel Perry. A new episode comes out every Tuesday, and there are more than 150 episodes to choose from.",
                "Our message is simple: midlife isn't the decline. It's the comeback. Every episode is about getting stronger, sleeping better, handling stress and feeling like yourself again, explained the way a coach would explain it to you in the gym.",
            ]),
            ("What you'll hear", [
                "- Strength training and staying active after 40, for beginners and lifelong exercisers",
                "- Energy, sleep, stress and recovery",
                "- Nutrition that fits a busy life",
                "- Conversations with coaches, doctors and researchers about aging well",
            ]),
            ("Your hosts", [
                "**Brad Davidson** is a performance coach who has worked with NFL, MLB, PGA, LIV Golf and NCAA athletes. He's the author of *The Stark Naked 21 Day Metabolic Reset* (HarperOne) and co-owner of The Weight Room in Costa Mesa, California. More about Brad: [braddavidson.com](https://www.braddavidson.com).",
                "**Raquel Perry** has spent over 40 years in the fitness industry, focused on midlife and older exercisers. She teaches yoga at [Ra Yoga](https://rayoga.com/class-schedule/) and is on Instagram as [@thefitnessstalker](https://www.instagram.com/thefitnessstalker/).",
            ]),
            ("Where to listen", [
                f"- [Apple Podcasts]({APPLE})",
                "- [Spotify](https://open.spotify.com/show/3tqPkyrI7RFomO63JA2n7v)",
                "- [YouTube](https://www.youtube.com/@YourUltimateComeback)",
                "- [RSS feed](https://feeds.buzzsprout.com/1449706.rss)",
            ]),
            ("A note on health advice", [
                "The podcast is for education and entertainment. It isn't medical advice. Talk with your doctor before you change your health plan.",
            ]),
        ],
    },
    "contact": {
        "title": "Contact",
        "meta": "Contact Your Ultimate Comeback: send a question for the show, a guest idea or a note to hosts Brad Davidson and Raquel Perry.",
        "kicker": "Contact",
        "sections": [
            (None, [
                "We read every message. The best way to reach the show is by email, and Instagram DMs work too.",
            ]),
            ("Email", [
                "**brad@braddavidson.com**",
                "Use this address for questions you'd like us to answer on the show, guest ideas, interview and speaking requests, and anything else about the podcast. Put \"Podcast\" in the subject line so it reaches the right place.",
            ]),
            ("Instagram", [
                "- The podcast: [@yourultimatecomeback](https://www.instagram.com/yourultimatecomeback/)",
                "- Brad Davidson: [@fitnesscoachbrad](https://www.instagram.com/fitnesscoachbrad/)",
                "- Raquel Perry: [@thefitnessstalker](https://www.instagram.com/thefitnessstalker/)",
            ]),
            ("Train with us", [
                "Brad coaches in person in Costa Mesa, California. For small-group strength classes, see [The Weight Room](https://www.theweightroom.us). For one-on-one coaching with Brad, apply at [braddavidson.com](https://www.braddavidson.com/#one). Raquel teaches yoga at [Ra Yoga](https://rayoga.com/class-schedule/).",
            ]),
            ("Before you write", [
                "We can't give personal medical advice by email or DM. For anything about your own health, please talk with your doctor.",
            ]),
        ],
    },
    "privacy": {
        "title": "Privacy Policy",
        "meta": "Privacy policy for yourultimatecomebackpodcast.com: what this site collects (very little), who hosts it, and how to contact us.",
        "kicker": "Last updated December 27, 2026",
        "sections": [
            (None, [
                "This policy covers the Your Ultimate Comeback podcast website, yourultimatecomebackpodcast.com. The site is run by Brad Davidson, host of the podcast. We keep this simple: the site is a small information site about the show, and it collects as little as possible.",
            ]),
            ("What we collect", [
                "This site has no accounts, no sign-up forms and no shopping cart. We don't ask for your name, email or payment details here, and we don't set advertising or tracking cookies.",
                "Like every website, the servers that deliver these pages receive basic technical information when you visit, such as your IP address, browser type and the page you asked for. This is used to deliver the page, keep the site secure and count visits in aggregate.",
            ]),
            ("Who hosts the site", [
                "The site is hosted on Cloudflare, which processes that technical information on our behalf. See the [Cloudflare privacy policy](https://www.cloudflare.com/privacypolicy/).",
                "When you press play on an episode, the audio streams from our podcast host, Buzzsprout, which receives the same kind of technical information. See the [Buzzsprout privacy policy](https://www.buzzsprout.com/privacy).",
            ]),
            ("Links to other sites", [
                "This site links to Apple Podcasts, Spotify, YouTube, Instagram and our other websites. Those sites have their own privacy policies, and we're not responsible for how they handle your information.",
            ]),
            ("If you email us", [
                "If you email brad@braddavidson.com, we use your message and email address only to reply to you or, if you ask a question for the show, to answer it on air. We won't use your full name on the show without your permission, and we don't sell or share your contact details.",
            ]),
            ("Children", [
                "The podcast and this site are made for adults. We don't knowingly collect information from children under 13.",
            ]),
            ("Changes and questions", [
                "If we change this policy, we'll update the date at the top of this page. Questions about privacy? Email brad@braddavidson.com.",
            ]),
        ],
    },
}

CSS = """@font-face{font-family:Anton;src:url(/assets/fonts/anton-latin-400-normal.woff2) format("woff2");font-display:swap}
@font-face{font-family:Montserrat;src:url(/assets/fonts/montserrat-latin-500-normal.woff2) format("woff2");font-weight:400 500;font-display:swap}
@font-face{font-family:Montserrat;src:url(/assets/fonts/montserrat-latin-800-normal.woff2) format("woff2");font-weight:800 900;font-display:swap}
:root{--navy:#0B1B2B;--teal-d:#0A7A70;--aqua:#2EE6C5;--ink:#1A1F1E;--mute:#5B6770}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Montserrat,"Helvetica Neue",Arial,sans-serif;font-size:16.5px;line-height:1.65;color:var(--ink);background:#fff}
a{color:var(--teal-d)}
header{background:var(--navy)}
header .bar{max-width:880px;margin:0 auto;padding:0 24px;height:76px;display:flex;align-items:center;justify-content:space-between}
.logo{font-family:Anton,Impact,sans-serif;color:#fff;text-decoration:none;font-size:22px;letter-spacing:.02em;text-transform:uppercase}
.logo span{color:var(--aqua)}
.listen{background:var(--aqua);color:var(--navy);padding:9px 16px;border-radius:999px;font-weight:800;font-size:14px;text-decoration:none}
main{max-width:880px;margin:0 auto;padding:56px 24px 80px}
.kicker{font-weight:800;font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:var(--teal-d)}
h1{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;line-height:1.05;font-size:clamp(38px,6vw,60px);margin:8px 0 22px}
h2{font-weight:800;font-size:21px;line-height:1.25;margin:38px 0 10px}
p{margin:0 0 14px}ul{margin:0 0 14px;padding-left:22px}li{margin:0 0 6px}
footer{background:#07131F;color:#9FB2BD;font-size:13px}
footer .bar{max-width:880px;margin:0 auto;padding:28px 24px;display:flex;flex-wrap:wrap;gap:8px 20px}
footer a{color:#DCE6EA;text-decoration:none}footer a:hover{color:#fff}"""


def inline_html(s):
    s = html.escape(s, quote=False)
    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda m: f'<a href="{m.group(2)}">{m.group(1)}</a>', s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", s)
    return s


def blocks_html(lines):
    out, items = [], []
    for line in lines + [""]:
        if line.startswith("- "):
            items.append(f"<li>{inline_html(line[2:])}</li>")
            continue
        if items:
            out.append("<ul>" + "".join(items) + "</ul>")
            items = []
        if line:
            out.append(f"<p>{inline_html(line)}</p>")
    return "\n".join(out)


def render_html(slug, page):
    body = []
    for heading, lines in page["sections"]:
        if heading:
            body.append(f"<h2>{html.escape(heading)}</h2>")
        body.append(blocks_html(lines))
    title = f"{page['title']} · Your Ultimate Comeback Podcast"
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(page['meta'])}">
<link rel="canonical" href="{SITE}/{slug}/">
<link rel="alternate" type="text/markdown" href="/{slug}/index.md">
<link rel="icon" href="/assets/img/cover.jpg">
<style>
{CSS}
</style>
</head>
<body>
<header><div class="bar"><a class="logo" href="/">Your Ultimate <span>Comeback</span></a><a class="listen" href="{APPLE}" target="_blank" rel="noopener">Listen</a></div></header>
<main>
<p class="kicker">{html.escape(page['kicker'])}</p>
<h1>{html.escape(page['title'])}</h1>
{chr(10).join(body)}
</main>
<footer><div class="bar"><a href="/">Podcast home</a><a href="/about/">About</a><a href="/contact/">Contact</a><a href="/privacy/">Privacy</a><a href="/llms.txt">For AI agents</a></div></footer>
</body>
</html>
"""


def render_md(slug, page):
    out = [f"# {page['title']} | Your Ultimate Comeback Podcast", "", f"HTML version: {SITE}/{slug}/", ""]
    if page["kicker"] != page["title"] and page["kicker"].startswith("Last updated"):
        out += [page["kicker"], ""]
    for heading, lines in page["sections"]:
        if heading:
            out += [f"## {heading}", ""]
        prev_list = False
        for line in lines:
            is_list = line.startswith("- ")
            if prev_list and not is_list:
                out.append("")
            out.append(line)
            if not is_list:
                out.append("")
            prev_list = is_list
        if prev_list:
            out.append("")
    out += ["---", "", f"Site index for agents: {SITE}/llms.txt · Sitemap: {SITE}/sitemap.xml", ""]
    return "\n".join(out)


def outputs():
    files = {}
    for slug, page in PAGES.items():
        files[f"{slug}/index.html"] = render_html(slug, page)
        files[f"{slug}/index.md"] = render_md(slug, page)
    return files


def main():
    check = "--check" in sys.argv
    stale = []
    for rel, text in outputs().items():
        path = ROOT / rel
        if check:
            if not path.exists() or path.read_text() != text:
                stale.append(rel)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text)
    if stale:
        print("stale:", ", ".join(stale))
        sys.exit(1)


if __name__ == "__main__":
    main()
