"""Builds the Android launcher icons and the TV banner from the MetsXMFanZone TV app icon (tv-app/icons/tv-icon.png).
The launcher icon is the dark blue MetsXMFanZone tile with an orange circle around the icon artwork.
Run from tv-app/ after `npx cap add android`."""
import os
import sys
from PIL import Image, ImageDraw

SRC = sys.argv[1] if len(sys.argv) > 1 else "icons/tv-icon.png"
RES = "android/app/src/main/res"
BG_HEX = "#0B3A8C"
icon = Image.open(SRC).convert("RGBA")
icon = icon.crop(icon.getbbox())

ORANGE = (255, 89, 16)

def navy(S):
    """The dark blue MetsXMFanZone gradient."""
    c1, c2 = (15, 79, 147), (7, 17, 29)
    g = Image.new("RGB", (S, S))
    pix = g.load()
    for y in range(S):
        for x in range(S):
            t = min(1, max(0, (x * 0.35 + y * 0.65) / S))
            pix[x, y] = tuple(int(c1[i] * (1 - t) + c2[i] * t) for i in range(3))
    return g

def ringed(S, ring_d, art_d, shape=None):
    """Navy square (or shape) with an orange circle around the artwork (Dec 2026)."""
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    mask = Image.new("L", (S, S), 255 if shape is None else 0)
    if shape == "rounded":
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=255)
    elif shape == "circle":
        ImageDraw.Draw(mask).ellipse((0, 0, S - 1, S - 1), fill=255)
    img.paste(navy(S), (0, 0), mask)
    w = max(2, int(S * 0.035))
    o = (S - ring_d) / 2
    ImageDraw.Draw(img).ellipse((o, o, o + ring_d, o + ring_d), outline=ORANGE, width=w)
    # Cut the artwork's square tile to a circle so it sits neatly inside the orange ring.
    a = art(art_d)
    cm = Image.new("L", a.size, 0)
    ImageDraw.Draw(cm).ellipse((0, 0, a.width - 1, a.height - 1), fill=255)
    a.putalpha(Image.composite(a.split()[3], Image.new("L", a.size, 0), cm))
    img.alpha_composite(a, ((S - a.width) // 2, (S - a.height) // 2))
    return img

def tile(px):
    """Square launcher icon: rounded dark blue tile with an orange circle around the artwork."""
    S = px * 4
    return ringed(S, int(S * 0.90), int(S * 0.83), "rounded").resize((px, px), Image.LANCZOS)

def tile_round(px):
    """Round launcher icon: dark blue circle with an orange circle edge and the artwork inside."""
    S = px * 4
    return ringed(S, int(S * 0.94), int(S * 0.87), "circle").resize((px, px), Image.LANCZOS)

def adaptive_foreground(px, round_shape=False):
    """Adaptive-icon layer (108dp canvas; launchers show the middle 72dp in their own shape).
    The orange circle sits just inside the visible area, so every launcher shape shows a full orange ring."""
    S = px * 4
    return ringed(S, int(S * 0.63), int(S * 0.585)).resize((px, px), Image.LANCZOS)

def art(size):
    s = max(icon.size)
    sq = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    sq.paste(icon, ((s - icon.width) // 2, (s - icon.height) // 2))
    return sq.resize((size, size), Image.LANCZOS)

os.makedirs(f"{RES}/drawable", exist_ok=True)
banner = Image.new("RGBA", (320, 180), (7, 16, 31, 255))
ImageDraw.Draw(banner).ellipse((80, 10, 240, 170), outline=ORANGE, width=6)
a = art(150)
cm = Image.new("L", a.size, 0)
ImageDraw.Draw(cm).ellipse((0, 0, a.width - 1, a.height - 1), fill=255)
a.putalpha(Image.composite(a.split()[3], Image.new("L", a.size, 0), cm))
banner.alpha_composite(a, ((320 - 150) // 2, (180 - 150) // 2))
banner.convert("RGB").save(f"{RES}/drawable/tv_banner.png")

sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for density, px in sizes.items():
    folder = f"{RES}/mipmap-{density}"
    os.makedirs(folder, exist_ok=True)
    full = tile(px)
    full.save(f"{folder}/ic_launcher.png")
    tile_round(px).save(f"{folder}/ic_launcher_round.png")
    adaptive_foreground(int(px * 108 / 48)).save(f"{folder}/ic_launcher_foreground.png")
    adaptive_foreground(int(px * 108 / 48), True).save(f"{folder}/ic_launcher_round_foreground.png")

os.makedirs(f"{RES}/values", exist_ok=True)
with open(f"{RES}/values/ic_launcher_background.xml", "w") as f:
    f.write(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{BG_HEX}</color>\n</resources>\n')
# Square launchers get the rounded-square border, round launchers get the circle border.
os.makedirs(f"{RES}/mipmap-anydpi-v26", exist_ok=True)
for name, fg in (("ic_launcher", "ic_launcher_foreground"), ("ic_launcher_round", "ic_launcher_round_foreground")):
    with open(f"{RES}/mipmap-anydpi-v26/{name}.xml", "w") as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/' + fg + '"/>\n</adaptive-icon>\n')
print("Launcher icons written.")
