#!/usr/bin/env python3
"""Builds the Gentleskin site: content/*.html -> pages with the shared shell.

    python3 build.py

Each content file starts with a header block, then the body HTML:

    title: How to stop picking your skin
    description: One sentence for search results.
    path: guides/how-to-stop-picking-skin/   (index.html is written there)
    answer: Two or three plain sentences that answer the page's question.
    updated: 2026-12-28   (optional: this page's date in the sitemap, when newer than UPDATED)
    test: yes   (optional: the skin picking test is on the page; see TEST_HEAD)
    ---

`answer:` (guides) is shown in a box under the title and goes into the
Article JSON-LD as `abstract`, so search and AI answers can quote it.
`{{include:name}}` in a body pastes content/parts/name.html (the test is on the
home page and on its own page).
    <h1>...</h1>
"""
import html, json, os, re

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = "https://gentleskin.app"
APP_ID = "6789245158"
# PostHog: the app's project, public client key (it ships in the app too). Site events have $lib = web.
POSTHOG_KEY = "phc_CfdvY9vZ7tsSTz7Pk83aE6ErFdW7F2CEennZUE8FTcmY"
UPDATED = "2026-11-15"
# Changes with style.css, so browsers never keep an old copy.
CSS_V = __import__("hashlib").md5(open(os.path.join(ROOT, "style.css"), "rb").read()).hexdigest()[:8]


def store(ct):
    # App Store link with a campaign token, so App Store Connect shows where installs came from.
    return f"https://apps.apple.com/app/apple-store/id{APP_ID}?pt=668857691&ct={ct}&mt=8"


# Short links for bios, creators and DMs: gentleskin.app/go/<name>/ counts the
# click in PostHog (go_click {ct}), then goes to the App Store with that ct.
# App Store Connect hides a campaign until 5 Apple Accounts installed from it;
# PostHog sees every click. Add a creator here, rebuild, push.
GO = {
    "tiktok": "tiktok_bio",
    "tiktok-ad": "tiktok_ad",
    "reddit-ad": "reddit_ad",
    "ig": "ig_bio",
    "yt": "yt",
    "kim": "creator_kimonskin",
    "bfrbpodcast": "creator_bfrbpodcast",
    "pickingme": "creator_pickingme",
    "sps": "creator_skinpickingsupport",
    "therapist": "therapist",
}


def go_page(name, ct):
    url = store(ct)
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Gentleskin</title>
<meta http-equiv="refresh" content="2;url={url}">
<script>
try {{
  navigator.sendBeacon("https://us.i.posthog.com/i/v0/e/", JSON.stringify({{
    api_key: "{POSTHOG_KEY}", event: "go_click",
    distinct_id: "go_" + Math.random().toString(36).slice(2),
    properties: {{ct: "{ct}", link: "{name}", site: "gentleskin.app", $referrer: document.referrer, $process_person_profile: false}}
  }}));
}} catch (e) {{}}
location.replace("{url}");
</script>
</head><body><a href="{url}">Open Gentleskin on the App Store</a></body></html>
"""


# Spanish pages (lang: es) get Spanish chrome. `alt:` in a page's header names
# its counterpart in the other language, for hreflang.
CHROME = {
    "en": {"test": "Test", "guides": "Guides", "guides_path": "guides/", "get": "Get the app",
           "foot": "Gentleskin is a self-tracking tool, not a medical device. It doesn't diagnose or treat any condition.",
           "privacy": "Privacy", "support": "Support"},
    "es": {"guides": "Guías", "guides_path": "es/guias/", "get": "Descargar la app",
           "foot": "Gentleskin es una herramienta para registrarte, no un dispositivo médico. No diagnostica ni trata ninguna condición.",
           "privacy": "Privacidad", "support": "Ayuda"},
}


# The short answer box under a guide's title (header field `answer:`).
ANSWER_LABEL = {"en": "In short", "es": "En resumen"}


def add_answer(body, answer, lang):
    box = (f'\n<div class="answer"><p><span class="answer-label">{ANSWER_LABEL[lang]}</span>'
           f'{html.escape(answer, quote=False)}</p></div>')
    # After the "Updated ..." line if there is one, otherwise right after the title.
    m = re.search(r'<p class="meta">.*?</p>', body) or re.search(r"</h1>", body)
    return body[:m.end()] + box + body[m.end():]


# On the pages with the skin picking test. gsKeep: true = keep the answers, false = don't, null = ask first.
# European time zones are asked, and so is a browser that hides its zone. Until gsKeep is true, clicks,
# heatmaps and answers stay in the browser: only the events named here leave it. Screen recording is always off.
TEST_HEAD = """window.gsKeep = (function () {
  var z = ""; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  return !z || /^(Europe|Arctic|Etc)\\/|^(UTC|UCT|GMT|Zulu|Universal|GB|GB-Eire|Eire|Portugal|Poland|Turkey|Iceland|CET|MET|EET|WET|W-SU)$|^Atlantic\\/(Reykjavik|Canary|Madeira|Azores|Faroe|Faeroe|Jan_Mayen)$|^Africa\\/Ceuta$|^Asia\\/(Nicosia|Famagusta)$|^America\\/(Martinique|Guadeloupe|Cayenne|Marigot|St_Barthelemy)$|^Indian\\/(Reunion|Mayotte)$/.test(z) ? null : true;
})();
function gsOnlyKept(e) {
  return !e || window.gsKeep === true || /^(\\$pageview|\\$pageleave|\\$web_vitals|web_test_start|web_test_done|web_store_click|web_waitlist)$/.test(e.event) ? e : null;
}
"""


def shell(title, description, path, body, depth, kind, image="img/header.jpg", ct=None, lang="en", alt=None, answer=None, has_test=False, updated=None):
    up = "../" * depth
    url = SITE + "/" + path
    c = CHROME[lang]
    test = f'<a href="{up}skin-picking-test/">{c["test"]}</a>' if "test" in c else ""  # English only so far
    body = re.sub(r"\{\{include:([\w-]+)\}\}", lambda m: open(os.path.join(ROOT, "content", "parts", m.group(1) + ".html")).read().strip(), body)
    track = "window.gsKeep === true" if has_test else "true"
    hreflang = ""
    if alt:
        alt = alt.strip("/") + "/"
        en, es = (path, alt) if lang == "en" else (alt, path)
        hreflang = (f'<link rel="alternate" hreflang="en" href="{SITE}/{en}">\n'
                    f'<link rel="alternate" hreflang="es" href="{SITE}/{es}">\n'
                    f'<link rel="alternate" hreflang="x-default" href="{SITE}/{en}">\n')
    ld = [{
        "@context": "https://schema.org", "@type": "MobileApplication",
        "name": "Gentleskin: Skin Picking", "operatingSystem": "iOS",
        "applicationCategory": "HealthApplication",
        "url": SITE + "/", "installUrl": store("web"),
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD",
                   "description": "7-day free trial, then a yearly or monthly membership"},
    }]
    if kind == "article":
        ld.append({
            "@context": "https://schema.org", "@type": "Article", "headline": title,
            "description": description, "dateModified": updated or UPDATED, "mainEntityOfPage": url,
            "author": {"@type": "Organization", "name": "Gentleskin"}, "inLanguage": lang,
        })
        if answer:
            ld[-1]["abstract"] = answer
    if answer:
        body = add_answer(body, answer, lang)
    faq = re.findall(r"<details><summary>(.*?)</summary>\s*<p>(.*?)</p>", body, re.S)
    if faq:
        ld.append({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": re.sub("<.*?>", "", q),
             "acceptedAnswer": {"@type": "Answer", "text": re.sub("<.*?>", "", a).strip()}}
            for q, a in faq]})
    body = body.replace("{{store}}", store(ct or ("web" if kind == "home" else "web_guide"))).replace("{{up}}", up)
    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description)}">
<link rel="canonical" href="{url}">
{hreflang}<meta name="apple-itunes-app" content="app-id={APP_ID}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(description)}">
<meta property="og:image" content="{SITE}/{image}">
<meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FBF1F3">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="{up}img/icon-192.png">
<link rel="icon" type="image/png" sizes="96x96" href="{up}img/icon-96.png">
<link rel="apple-touch-icon" href="{up}img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;600&family=Castoro:ital@0;1&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{up}style.css?v={CSS_V}">
<script>
!function(t,e){{var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){{function g(t,e){{var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){{t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){{var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}},u.people.toString=function(){{return u.toString(1)+".people (stub)"}},o="init capture register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag identify alias people.set people.set_once set_config".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])}},e.__SV=1)}}(document,window.posthog||[]);
{TEST_HEAD if has_test else ''}posthog.init("{POSTHOG_KEY}", {{api_host: "https://us.i.posthog.com", cookieless_mode: "always", capture_pageview: true, capture_pageleave: true, enable_heatmaps: {track}, autocapture: {track}{", disable_session_recording: true, before_send: gsOnlyKept" if has_test else ""}}});
var tz = ""; try {{ tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; }} catch (e) {{}}
posthog.register({{site: "gentleskin.app", tz: tz, browser_lang: navigator.language || ""}});
document.addEventListener("click", function (e) {{
  var a = e.target.closest && e.target.closest("a[href*='apps.apple.com']");
  if (!a) return;
  var place = a.closest(".hero") ? "hero" : a.closest("nav") ? "nav" : a.closest(".cta-line") ? "guide_end" : "other";
  posthog.capture("web_store_click", {{place: place, page: location.pathname}});
}});
</script>
<script type="application/ld+json">{json.dumps(ld if len(ld) > 1 else ld[0])}</script>
</head>
<body>
<header class="top"><div class="wrap">
  <a class="brand" href="{up or './'}"><img src="{up}img/icon.png" alt="">Gentleskin</a>
  <nav>{test}<a href="{up}{c['guides_path']}">{c['guides']}</a><a class="get" href="{store('web_nav')}">{c['get']}</a></nav>
</div></header>
{body}
<footer><div class="wrap">
  <span>{c['foot']}</span>
  <span><a href="https://pivotrooky.github.io/privacy-policies/gentleskin/">{c['privacy']}</a> · <a href="https://pivotrooky.github.io/privacy-policies/gentleskin/support/">{c['support']}</a></span>
</div></footer>
</body>
</html>
"""


def main():
    import next_es
    next_es.main()  # the Spanish /next, from the English one
    pages = []
    for name in sorted(os.listdir(os.path.join(ROOT, "content"))):
        if not name.endswith(".html"):
            continue
        raw = open(os.path.join(ROOT, "content", name)).read()
        head, body = raw.split("\n---\n", 1)
        meta = dict(line.split(": ", 1) for line in head.strip().splitlines())
        path = meta["path"].strip("/")
        path = path + "/" if path else ""
        is_guide = path.startswith(("guides/", "es/guias/")) and path not in ("guides/", "es/guias/")
        kind = "home" if not path else ("article" if is_guide else "list")
        out_dir = os.path.join(ROOT, path)
        os.makedirs(out_dir, exist_ok=True)
        page = shell(meta["title"], meta["description"], path, body, path.count("/"), kind,
                     meta.get("image", "img/header.jpg"), meta.get("ct"),
                     meta.get("lang", "en"), meta.get("alt"), meta.get("answer"), "test" in meta, meta.get("updated"))
        open(os.path.join(out_dir, "index.html"), "w").write(page)
        pages.append((path, meta))
        print("wrote", path or "/")

    for name, ct in GO.items():
        out_dir = os.path.join(ROOT, "go", name)
        os.makedirs(out_dir, exist_ok=True)
        open(os.path.join(out_dir, "index.html"), "w").write(go_page(name, ct))
        print("wrote", f"go/{name}/")

    urls = "".join(f"  <url><loc>{SITE}/{p}</loc><lastmod>{m.get("updated", UPDATED)}</lastmod></url>\n" for p, m in pages)
    open(os.path.join(ROOT, "sitemap.xml"), "w").write(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n')
    open(os.path.join(ROOT, "robots.txt"), "w").write(f"User-agent: *\nAllow: /\nDisallow: /ig/\n\nSitemap: {SITE}/sitemap.xml\n")

    # llms.txt: a plain map of the site for AI assistants that read it.
    lines = ["# Gentleskin", "",
             "> A gentle iPhone app for tracking skin picking (dermatillomania, excoriation disorder) "
             "and other body-focused repetitive behaviors (BFRBs). Log a pick in two taps, see patterns, "
             "ride out urges, and make a PDF report for a therapist.", "",
             f"- App Store: https://apps.apple.com/app/id{APP_ID}",
             "- Price: 7-day free trial, then $39.99/year or $5.99/month (US; varies by region)", "",
             "## Free tools", ""]
    lines += [f"- [{m['title']}]({SITE}/{p}): {m['description']}" for p, m in pages if p in ("urge-timer/", "skin-picking-test/")]
    lines += ["", "## Guides", ""]
    lines += [f"- [{m['title']}]({SITE}/{p}): {m['description']}" for p, m in pages if p.startswith("guides/") and p != "guides/"]
    lines += ["", "## Guías en español", ""]
    lines += [f"- [{m['title']}]({SITE}/{p}): {m['description']}" for p, m in pages if p.startswith("es/guias/") and p != "es/guias/"]
    open(os.path.join(ROOT, "llms.txt"), "w").write("\n".join(lines) + "\n")


if __name__ == "__main__":
    main()
