"""Run after `npx cap add android`, from the app folder.
Replaces Capacitor's default white splash with the MetsXMFanZone badge on navy
(with "Ultimate Destination / Where The Fans Go" in orange under it), and makes
the Android 12+ launch screen and window navy too, so opening the app never flashes white.
Usage: python3 scripts/make_splash.py ../src/assets/metsxmfanzone-logo-auth.png
"""
import glob
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

NAVY = (7, 17, 29)  # #07111d, the site's background
HEX = "#07111d"
res = Path("android/app/src/main/res")
logo = Image.open(sys.argv[1]).convert("RGBA")

ORANGE = (255, 89, 16)  # #FF5910
TAGLINE = ["ULTIMATE DESTINATION", "WHERE THE FANS GO"]


def bold_font(px):
    for path in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
    ):
        if Path(path).exists():
            return ImageFont.truetype(path, px)
    return ImageFont.load_default(px)


def draw_spaced(draw, x, y, text, font, spacing):
    for ch in text:
        draw.text((x, y), ch, font=font, fill=ORANGE)
        x += draw.textlength(ch, font=font) + spacing


def spaced_width(draw, text, font, spacing):
    return sum(draw.textlength(ch, font=font) for ch in text) + spacing * (len(text) - 1)


files = glob.glob(str(res / "drawable*" / "splash.png"))
if not files:
    sys.exit("No splash.png files found")
for f in files:
    w, h = Image.open(f).size
    short = min(w, h)
    size = int(short * 0.42)
    mark = logo.copy()
    mark.thumbnail((size, size), Image.LANCZOS)
    canvas = Image.new("RGB", (w, h), NAVY)
    draw = ImageDraw.Draw(canvas)
    font_px = max(10, int(short * 0.045))
    font = bold_font(font_px)
    spacing = font_px * 0.12
    # Keep the words inside the screen width.
    while font_px > 10 and max(spaced_width(draw, t, font, spacing) for t in TAGLINE) > w * 0.86:
        font_px -= 1
        font = bold_font(font_px)
        spacing = font_px * 0.12
    gap = int(font_px * 1.0)
    line_h = int(font_px * 1.3)
    block = mark.height + gap + line_h * len(TAGLINE)
    top = (h - block) // 2
    canvas.paste(mark, ((w - mark.width) // 2, top), mark)
    y = top + mark.height + gap
    for t in TAGLINE:
        draw_spaced(draw, (w - spaced_width(draw, t, font, spacing)) / 2, y, t, font, spacing)
        y += line_h
    canvas.save(f, optimize=True)
print(f"Splash images written: {len(files)}")

styles = res / "values" / "styles.xml"
xml = styles.read_text()
launch_items = (
    f'        <item name="android:background">@drawable/splash</item>\n'
    f'        <item name="android:windowBackground">@drawable/splash</item>\n'
    f'        <item name="windowSplashScreenBackground">@color/mxf_navy</item>\n'
        f'        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\n'
)
xml, n1 = re.subn(
    r'(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)(.*?)(</style>)',
    lambda m: m.group(1) + "\n" + launch_items + "    " + m.group(3),
    xml,
    flags=re.S,
)
xml, n2 = re.subn(
    r'(<style name="AppTheme\.NoActionBar"[^>]*>)(.*?)(</style>)',
    lambda m: m.group(1) + m.group(2).rstrip() + f'\n        <item name="android:windowBackground">@color/mxf_navy</item>\n    ' + m.group(3)
    if "windowBackground" not in m.group(2) else m.group(0),
    xml,
    count=1,
    flags=re.S,
)
if not (n1 and n2):
    sys.exit("styles.xml patch failed")
styles.write_text(xml)
(res / "values" / "mxf_colors.xml").write_text(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="mxf_navy">{HEX}</color>\n</resources>\n')
print("Launch theme set to navy")
