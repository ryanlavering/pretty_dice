#!/usr/bin/env python3
"""Pass 5b contact sheet: python3 tools/oddball/sheet-5b.py DIR  (DIR/raw holds render-shot.mjs output dN-v?.png / dN_gem-..., panel-*.png from fair-shot.mjs); writes DIR/contact-sheet.png"""
import sys, os
from PIL import Image, ImageDraw, ImageFont
d = sys.argv[1]; font = ImageFont.load_default(size=16)
def tile(path, w, h, label, crop=None):
    if not os.path.exists(path): return Image.new('RGB', (w, h + 24), (60, 20, 20))
    im = Image.open(path).convert('RGB')
    if crop: im = im.crop(crop)
    im.thumbnail((w, h)); t = Image.new('RGB', (w, h + 24), (20, 22, 28)); t.paste(im, ((w - im.width) // 2, 0)); ImageDraw.Draw(t).text((6, h + 3), label, fill=(235, 235, 235), font=font); return t
rows = []
for kind, suffix in [('barrel', ''), ('gem', '_gem'), ('gum', '_gum')]:
    rows.append([tile(f'{d}/raw/d{n}{suffix}-f0.png', 300, 230, f'd{n}~{kind}', crop=(100, 60, 600, 470)) for n in (5, 7, 9, 11, 13)])
rows.append([tile(f'{d}/raw/d7_long-f0.png', 300, 230, 'd7~long', crop=(100, 60, 600, 470))] + [tile(f'{d}/panel-{p}.png', 300, 230, l) for p, l in [('1-default98', 'More dice, slider 98%'), ('2-off-gem', 'slider off, d9~gem'), ('3-off-gum', 'slider off, d9~gum')]] + [tile(f'{d}/panel-4-96.png', 300, 230, 'slider 96%')])
W = 5 * 300; H = sum(r[0].height for r in rows); sheet = Image.new('RGB', (W, H), (20, 22, 28)); y = 0
for r in rows:
    for i, t in enumerate(r): sheet.paste(t, (i * 300, y))
    y += r[0].height
sheet.save(f'{d}/contact-sheet.png'); print(sheet.size)
