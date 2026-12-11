"""Register the backpack foreground directly from the five painted jackets."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCES = [(73,187,400,574),(500,186,830,575),(885,188,1209,574),
           (1289,188,1636,575),(1758,187,2102,575)]
art = Image.open(ROOT / 'assets/hero-v14/trunks.png').convert('RGBA')
output = Image.new('RGBA', art.size)
for view, box in zip(('S','SE','E','NE','N'), SOURCES):
    sprite = art.crop(box)
    pixels = np.asarray(sprite).astype(float)
    red, green, blue, alpha = pixels.transpose(2,0,1)
    y, x = np.indices(red.shape, dtype=float)
    x /= sprite.width
    y /= sprite.height
    orange = (red > 95) & (red > green*1.31) & (green > blue*1.30) & (alpha > 24)
    if view == 'E':
        orange &= (x > .35) & (y < .68)
    elif view == 'NE':
        orange &= (x > .54) & (y < .43)
    elif view == 'N':
        # The cool metal clasp and its dark outline belong to the backpack.
        orange |= (x > .45) & (x < .56) & (y > .48) & (y < .70)
    mask = Image.fromarray((orange*255).astype('uint8')).filter(ImageFilter.MaxFilter(7))
    out_alpha = np.minimum(np.asarray(sprite.getchannel('A')), np.asarray(mask))
    sprite.putalpha(Image.fromarray(out_alpha))
    output.paste(sprite, box[:2])
target = ROOT / 'assets/hero-v16'
target.mkdir(exist_ok=True)
output.save(target / 'gear.png', optimize=True)
