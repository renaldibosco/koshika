#!/usr/bin/env python3
"""Rebuild the A4 noticeboard poster.

    pip install segno playwright && playwright install chromium
    python tools/poster/build.py

Writes qr.svg (regenerated from URL) and "Koshika poster A4.pdf" beside this file.
The PDF is vector, so it scales to A3 without loss when printing.
"""
import pathlib, segno
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).parent
URL = "https://koshika-dun.vercel.app"

segno.make(URL, error="q").save(HERE / "qr.svg", kind="svg", scale=10, border=0,
                                dark="#0f172a", light=None)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 794, "height": 1123})
    pg.goto((HERE / "poster.html").resolve().as_uri())
    pg.wait_for_timeout(500)
    h = pg.evaluate("document.body.scrollHeight")
    if h > 1123:
        raise SystemExit(f"poster is {h}px tall; A4 is 1123px — it would spill onto page 2")
    pg.pdf(path=str(HERE / "Koshika poster A4.pdf"), format="A4", print_background=True,
           margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
    b.close()
print("wrote", HERE / "Koshika poster A4.pdf")
