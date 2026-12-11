"""Build Xingche's sprites using Pillow and NumPy.

Run with no arguments to extract the two project sheets. To prepare pure-green
production sheets from ImageGen, pass --generated POSES.png WALK.png first.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "work/hero-v17"
ASSETS = ROOT / "assets/v17"
SPRITES = ASSETS / "chars/hero"
DIRECTIONS = ["S", "SE", "E", "NE", "N"]
NAMES = [
    DIRECTIONS + ["S_wave", "SE_wave", "E_wave", "SE_read", "SE_carry"],
    [f"{direction}_walk{phase}" for phase in (1, 2) for direction in DIRECTIONS],
]
SHEETS = [WORK / f"hero_{kind}_raw.png" for kind in ("poses", "walk")]
GREEN = (0, 255, 0)


def cells(image):
    """Choose an empty gutter near each nominal grid boundary, avoiding hair tips."""
    rgb = np.asarray(image, dtype=np.int16)
    red, green, blue = rgb.transpose(2, 0, 1)
    ink = green - np.maximum(red, blue) < 55

    def gutter(empty, target, radius):
        options = np.flatnonzero(empty & (np.abs(np.arange(len(empty)) - target) <= radius))
        if not len(options):
            raise ValueError(f"No clear gutter near {target}")
        return int(options[np.argmin(np.abs(options - target))])

    w, h = image.size
    mid = gutter(~ink.any(axis=1), h // 2, h // 10)
    for top, bottom in ((0, mid), (mid, h)):
        empty = ~ink[top:bottom].any(axis=0)
        cuts = [0] + [gutter(empty, round(w * i / 5), w // 20) for i in range(1, 5)] + [w]
        for left, right in zip(cuts, cuts[1:]):
            yield image.crop((left, top, right, bottom))


def key(cell):
    rgb = np.array(cell, dtype=np.float32)
    red, green, blue = rgb.transpose(2, 0, 1)
    hue, saturation, _ = np.asarray(cell.convert("HSV")).transpose(2, 0, 1)
    excess = green - np.maximum(red, blue)
    key_hue = (hue >= 55) & (hue <= 112) & (saturation > 72)
    candidate = key_hue & (excess > 26)
    # Pad the image to seed all four edges with one flood fill.
    mask = ImageOps.expand(Image.fromarray(candidate.astype("uint8")), 1, fill=1)
    ImageDraw.floodfill(mask, (0, 0), 2)
    outside = np.asarray(mask)[1:-1, 1:-1] == 2
    # Only strong key-colored pockets inside enclosed outlines (e.g. case handle).
    clear = outside | (candidate & (excess > 100))
    rim = np.array(Image.fromarray(clear).convert("L").filter(ImageFilter.MaxFilter(5))) > 0
    alpha = np.ones(green.shape, dtype=np.float32)
    edge = rim & ~clear & (excess > 0)
    alpha[edge] = 1 - np.minimum(excess[edge] / 255, 0.95)
    green[edge] -= excess[edge]
    rgb[edge] /= alpha[edge, None]
    rgb[clear] = 0
    alpha[clear] = 0
    rgba = np.dstack((rgb, alpha * 255)).clip(0, 255).round().astype("uint8")
    out = Image.fromarray(rgba)
    return out.crop(out.getchannel("A").getbbox())


def prepare_sheet(source, target):
    # Repack the generated ink on an exact key color and shared feet baselines.
    # This also removes the tinted contact shadows occasionally painted by ImageGen.
    sheet = Image.new("RGB", (1600, 1024), GREEN)
    for i, cell in enumerate(cells(Image.open(source).convert("RGB"))):
        figure = key(cell)
        x = (i % 5) * 320 + (320 - figure.width) // 2
        y = (i // 5) * 512 + 464 - figure.height
        sheet.paste(figure, (x, y), figure)
    sheet.save(target)


def normalize(figure):
    size = (round(305 * figure.width / figure.height), 305)
    if size[0] > 256:
        raise ValueError("Figure exceeds the frame width")
    sprite = Image.new("RGBA", (256, 384))
    figure = figure.resize(size, Image.Resampling.LANCZOS)
    sprite.alpha_composite(figure, ((256 - size[0]) // 2, 357 - size[1]))
    return sprite


def portrait():
    # Supersample the glass/metal bezel. The portrait itself is a crop of SE.png.
    n = 768
    y, x = np.mgrid[:n, :n] / (n - 1)
    light = np.clip(1 - np.hypot(x - 0.27, y - 0.18) * 1.3, 0, 1)
    color = np.stack([14 + 35 * light, 36 + 133 * light, 74 + 145 * light], axis=-1)
    glass = Image.fromarray(color.astype("uint8")).convert("RGBA")
    draw = ImageDraw.Draw(glass)
    draw.polygon([(0, 50), (610, 0), (330, 310), (0, 430)], fill=(68, 152, 185))
    mask = Image.new("L", glass.size)
    ImageDraw.Draw(mask).ellipse((9, 9, 758, 758), fill=255)
    crop = Image.open(SPRITES / "SE.png").crop((12, 45, 244, 277))
    glass.alpha_composite(crop.resize(glass.size, Image.Resampling.LANCZOS))
    draw = ImageDraw.Draw(glass)
    draw.ellipse((9, 9, 758, 758), outline="#102245", width=19)
    draw.ellipse((19, 19, 748, 748), outline="#76d7ed", width=5)
    draw.arc((13, 13, 754, 754), 197, 286, fill="#efffff", width=8)
    draw.arc((13, 13, 754, 754), 14, 76, fill="#4195c3", width=8)
    draw.arc((13, 13, 754, 754), 139, 147, fill="#ffbd5b", width=8)
    glass.putalpha(mask)
    dest = ASSETS / "portraits/hero_SE.png"
    dest.parent.mkdir(parents=True, exist_ok=True)
    glass.resize((256, 256), Image.Resampling.LANCZOS).save(dest)


def contact_sheet():
    names = NAMES[0] + NAMES[1]
    w, h = 256, 344
    board = Image.new("RGB", (w * 5, h * 4))
    draw = ImageDraw.Draw(board)
    for y in range(0, board.height, 16):
        for x in range(0, board.width, 16):
            color = "#14223b" if (x // 16 + y // 16) % 2 else "#203452"
            draw.rectangle((x, y, x + 15, y + 15), fill=color)
    font = ImageFont.load_default(size=16)
    for i, name in enumerate(names):
        x, y = i % 5 * w, i // 5 * h
        sprite = Image.open(SPRITES / f"{name}.png").crop((0, 44, 256, 362))
        board.paste(sprite, (x, y), sprite)
        draw.text((x + w // 2, y + 326), name, font=font, anchor="mm", fill="#dcefff")
    board.save(WORK / "hero_contact.png")


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--generated", nargs=2, metavar=("POSES", "WALK"), type=Path)
    inputs = args.parse_args().generated
    WORK.mkdir(parents=True, exist_ok=True)
    SPRITES.mkdir(parents=True, exist_ok=True)
    if inputs:
        for source, target in zip(inputs, SHEETS):
            prepare_sheet(source, target)
    for sheet, names in zip(SHEETS, NAMES):
        for cell, name in zip(cells(Image.open(sheet).convert("RGB")), names):
            normalize(key(cell)).save(SPRITES / f"{name}.png")
    portrait()
    contact_sheet()


if __name__ == "__main__":
    main()
