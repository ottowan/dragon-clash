"""Copy the Dragon Sweeper sheets at a lighter size: python art/shrink.py ../dragon-sweeper/frontend/public/sprites frontend/public/sprites"""
import sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

SRC, OUT = sys.argv[1:3]
KINDS = ["fire", "water", "earth", "wind", "light", "dark"]
AGES = ["baby", "teen", "adult"]
CELL, THUMB = 224, 144


def one(name):
    im = Image.open(f"{SRC}/{name}.webp").convert("RGBA")
    im.resize((im.width * CELL // 320, im.height * CELL // 320), Image.LANCZOS).save(f"{OUT}/{name}.webp", quality=80, method=4)
    return im.crop((0, 0, 320, 320)).resize((THUMB, THUMB), Image.LANCZOS)


with ThreadPoolExecutor(6) as ex:
    first = list(ex.map(one, [f"{k}-{a}" for k in KINDS for a in AGES]))
    list(ex.map(one, [f"{k}-{a}" for k in KINDS for a in ("breath", "evolve")]))
sheet = Image.new("RGBA", (THUMB * 3, THUMB * 6))
for i, t in enumerate(first):
    sheet.paste(t, (i % 3 * THUMB, i // 3 * THUMB))
sheet.save(f"{OUT}/thumbs.webp", quality=85)
