#!/usr/bin/env python3
"""Contact sheet from render-shot.mjs output: python3 tools/oddball/sheet.py RAW_DIR OUT.png [cols] [tile] [v1|v2]
Each tile is cropped around the die and labelled: shape, rest face (result), result line (pd.faces) and, for read-down shapes, the numeral expected on top."""
import json, sys
from PIL import Image, ImageDraw, ImageFont
raw, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 5; tile = int(sys.argv[4]) if len(sys.argv) > 4 else 400
rows = [json.loads(l) for l in open(raw + '/results.jsonl')]
if len(sys.argv) > 5: rows = [r for r in rows if r['file'].endswith('-' + sys.argv[5] + '.png')]   # e.g. v1 or v2
font = ImageFont.load_default(size=17) if hasattr(ImageFont, 'load_default') else None
cap = 46; n = len(rows); R = (n + cols - 1) // cols
sheet = Image.new('RGB', (cols * tile, R * (tile + cap)), (20, 22, 28)); d = ImageDraw.Draw(sheet)
for i, r in enumerate(rows):
    im = Image.open(f"{raw}/{r['file']}").convert('RGB'); w, h = im.size
    c = im.crop((w // 2 - 235, 40, w // 2 + 235, 40 + 470)).resize((tile, tile))   # 470 px square crop around the centre
    x, y = (i % cols) * tile, (i // cols) * (tile + cap)
    sheet.paste(c.crop((0, 0, tile, tile)), (x, y))
    up = r.get('read') == 'up'
    d.text((x + 8, y + tile + 4), f"{r['id']}  face with value {r['want']} on the table", fill=(235, 235, 235), font=font)
    if up: d.text((x + 8, y + tile + 24), f"read up: result line = {r['got']} (top face)", fill=(150, 190, 255), font=font)
    else: d.text((x + 8, y + tile + 24), f"result line: {r['got']}   numeral on top should be: {r['want']}", fill=(120, 230, 140) if r['want'] == r['got'] else (255, 120, 120), font=font)
sheet.save(out); print(out, sheet.size)
