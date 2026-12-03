"""Run after `npx cap add android`, from the app folder.
Replaces Capacitor's default white splash with the MetsXMFanZone badge on navy, and makes
the Android 12+ launch screen and window navy too, so opening the app never flashes white.
Usage: python3 scripts/make_splash.py ../src/assets/metsxmfanzone-logo-auth.png
"""
import glob
import re
import sys
from pathlib import Path

from PIL import Image

NAVY = (7, 17, 29)  # #07111d, the site's background
HEX = "#07111d"
res = Path("android/app/src/main/res")
logo = Image.open(sys.argv[1]).convert("RGBA")

files = glob.glob(str(res / "drawable*" / "splash.png"))
if not files:
    sys.exit("No splash.png files found")
for f in files:
    w, h = Image.open(f).size
    size = int(min(w, h) * 0.42)
    mark = logo.copy()
    mark.thumbnail((size, size), Image.LANCZOS)
    canvas = Image.new("RGB", (w, h), NAVY)
    canvas.paste(mark, ((w - mark.width) // 2, (h - mark.height) // 2), mark)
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
