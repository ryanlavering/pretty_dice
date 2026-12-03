#!/usr/bin/env python3
"""Pass 1 contact sheet: python3 tools/oddball/sheet6.py DIR  (DIR holds desktop-*.png, phone-*.png from controls-shot.mjs and raw/ from render-shot.mjs); writes DIR/contact-sheet.png"""
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
d = sys.argv[1]; font = ImageFont.load_default(size=18)
def tile(path, w, h, label, crop=None):
    im = Image.open(path).convert('RGB')
    if crop: im = im.crop(crop)
    im.thumbnail((w, h)); t = Image.new('RGB', (w, h + 28), (20, 22, 28)); t.paste(im, ((w - im.width) // 2, 0)); ImageDraw.Draw(t).text((6, h + 4), label, fill=(235, 235, 235), font=font); return t
rows = []
panel = [(f'desktop-{n}.png', 'desktop ' + l) for n, l in [('1-closed', 'closed'), ('2-open', 'open'), ('3-N7-variants', 'N=7 variants'), ('4-N48', 'N=48')]]
rows.append([tile(f'{d}/{f}', 400, 300, l) for f, l in panel])
phone = [(f'phone-{n}.png', 'phone 390 ' + l) for n, l in [('1-closed', 'closed'), ('2-open', 'open'), ('3-N7-variants', 'N=7 variants'), ('4-N48', 'N=48')]]
rows.append([tile(f'{d}/{f}', 400, 520, l, crop=None) for f, l in phone])
nums = [('d24_pent-v1', 'd24~pent'), ('d12_triakis-v1', 'd12~triakis'), ('d8_scalenohedron-v1', 'd8~scalenohedron'), ('d24_hexakis-v1', 'd24~hexakis'), ('d7-v1', 'd7 sphere'), ('d7_long-v1', 'd7~long (staggered edges)'), ('d7_longface-v1', 'd7~longface (face numbers)'), ('d3-v1', 'd3 sphere'), ('d5-v1', 'd5 sphere'), ('d9-v1', 'd9 sphere'), ('d13-v1', 'd13 sphere')]
for i in range(0, len(nums), 4): rows.append([tile(f'{d}/raw/{f}.png', 400, 400, l, crop=(100, 60, 600, 470)) for f, l in nums[i:i + 4]])
W = 4 * 400; H = sum(r[0].height for r in rows); sheet = Image.new('RGB', (W, H), (20, 22, 28)); y = 0
for r in rows:
    for i, t in enumerate(r): sheet.paste(t, (i * 400, y))
    y += r[0].height
sheet.save(f'{d}/contact-sheet.png'); print(sheet.size)
