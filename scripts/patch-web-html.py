#!/usr/bin/env python3
"""Inject PWA tags and a GitHub Pages SPA fallback into the Expo web export."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "dist"
INDEX = ROOT / "index.html"
NEEDLE = '<meta name="theme-color" content="#075E54">'
PWA = """
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="G-Chat" />
    <meta name="application-name" content="G-Chat" />
    <link rel="manifest" href="/g-chat-app/app/manifest.webmanifest" />
    <link rel="icon" type="image/png" href="/g-chat-app/app/favicon.png" />
    <link rel="apple-touch-icon" href="/g-chat-app/app/apple-touch-icon.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/g-chat-app/app/apple-touch-icon.png" />
    <link rel="apple-touch-icon" sizes="167x167" href="/g-chat-app/app/apple-touch-icon-167.png" />
"""

html = INDEX.read_text()
html = html.replace(
    'content="width=device-width, initial-scale=1, shrink-to-fit=no"',
    'content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"',
)
if "apple-mobile-web-app-capable" not in html:
    if NEEDLE not in html:
        raise SystemExit("theme-color meta tag missing from dist/index.html")
    html = html.replace(NEEDLE, NEEDLE + "\n" + PWA, 1)
html = html.replace(
    "html,\n      body {\n        height: 100%;\n      }",
    "html,\n      body {\n        height: 100%;\n        background: #0E161B;\n      }",
    1,
)
INDEX.write_text(html)
# GitHub Pages serves /404.html for unknown URLs and keeps the original path.
# Asset URLs in this file are absolute, so the same shell works at the site root.
(ROOT / "404.html").write_text(html)
print("patched", INDEX, "and 404.html")
