#!/usr/bin/env python3
"""Regenerate the Android launcher icons and splash screens from icon-512.png.

Usage:  uv run --with pillow python scripts/generate-android-icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "icon-512.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"
SPLASH_BG = (5, 7, 12)  # app background #05070c

LAUNCHER = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FOREGROUND = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
SPLASH = {
    "drawable/splash.png": (480, 320),
    "drawable-land-mdpi/splash.png": (480, 320),
    "drawable-land-hdpi/splash.png": (800, 480),
    "drawable-land-xhdpi/splash.png": (1280, 720),
    "drawable-land-xxhdpi/splash.png": (1600, 960),
    "drawable-land-xxxhdpi/splash.png": (1920, 1280),
    "drawable-port-mdpi/splash.png": (320, 480),
    "drawable-port-hdpi/splash.png": (480, 800),
    "drawable-port-xhdpi/splash.png": (720, 1280),
    "drawable-port-xxhdpi/splash.png": (960, 1600),
    "drawable-port-xxxhdpi/splash.png": (1280, 1920),
}


def main():
    icon = Image.open(SRC).convert("RGBA")

    # Adaptive-icon background: the icon's own corner colour, so the foreground
    # blends into the same background on every launcher shape.
    bg = icon.convert("RGB").getpixel((2, 2))
    bg_xml = RES / "values" / "ic_launcher_background.xml"
    bg_xml.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<resources>\n'
        f'    <color name="ic_launcher_background">#{bg[0]:02x}{bg[1]:02x}{bg[2]:02x}</color>\n'
        '</resources>\n',
        encoding="utf-8",
    )

    for density, size in LAUNCHER.items():
        folder = RES / f"mipmap-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        flat = icon.resize((size, size), Image.LANCZOS)
        flat.save(folder / "ic_launcher.png")

        # Round launcher icon: circular crop.
        round_icon = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
        big = icon.resize((size * 4, size * 4), Image.LANCZOS)
        mask = Image.new("L", (size * 4, size * 4), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
        round_icon.paste(big, (0, 0), mask)
        round_icon.resize((size, size), Image.LANCZOS).save(folder / "ic_launcher_round.png")

        # Adaptive foreground: 108dp canvas, artwork inside the 66dp safe zone.
        fg_size = FOREGROUND[density]
        fg = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
        art = icon.resize((int(fg_size * 0.62), int(fg_size * 0.62)), Image.LANCZOS)
        offset = (fg_size - art.width) // 2
        fg.paste(art, (offset, offset), art)
        fg.save(folder / "ic_launcher_foreground.png")

    for rel, (w, h) in SPLASH.items():
        out = Image.new("RGB", (w, h), SPLASH_BG)
        logo_size = int(min(w, h) * 0.30)
        logo = icon.resize((logo_size, logo_size), Image.LANCZOS)
        out.paste(logo, ((w - logo_size) // 2, (h - logo_size) // 2), logo)
        path = RES / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        out.save(path)

    print(f"Android icons + splashes regenerated from {SRC.name} (background #{bg[0]:02x}{bg[1]:02x}{bg[2]:02x})")


if __name__ == "__main__":
    main()
