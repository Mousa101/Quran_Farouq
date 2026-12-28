"""يولّد شاشة البداية المتحركة (أندرويد 12+) من شعار الموقع. يُشغَّل عند تغيير الشعار فقط.

المشهد: المصحف يُفتح، ثم ترتفع الكلمات منه، ثم يُرسم القوس فوقها وتدور النجمة.
الشعار صورة، فنحوّله إلى مسارات ونقسمه حسب موضع كل قطعة (PARTS). شعار مختلف يحتاج مواضع مختلفة.
الأجهزة الأقدم تعرض splash_logo.png الثابت (make-icons.py).
"""
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "android/app/src/main/res/drawable-v31/splash_animated.xml"
logo = cv2.imdecode(np.fromfile(ROOT.parent / "frontend/public/logo.png", np.uint8), cv2.IMREAD_UNCHANGED)
H, W = logo.shape[:2]
CX = W / 2 - 0.5

GOLD, GREEN = "#BE8500", "#004D30"
solid = logo[..., 3] > 127
is_gold = logo[..., 2] > 110
MASKS = {GOLD: solid & is_gold, GREEN: solid & ~is_gold}

# اسم القطعة: (اللون، هل القطعة لها؟) — المربع المحيط x, y, w, h بمقاس الشعار الأصلي
PARTS = {
    "arch": (GOLD, lambda x, y, w, h: y < 50),
    "star": (GOLD, lambda x, y, w, h: 50 < y < 200),
    "word1": (GREEN, lambda x, y, w, h: y < 270),
    "word2": (GREEN, lambda x, y, w, h: 270 <= y < 590),
    "dots2": (GOLD, lambda x, y, w, h: 300 < y < 590),
    "word3": (GREEN, lambda x, y, w, h: 590 <= y < 800),
    "dots3": (GOLD, lambda x, y, w, h: 590 <= y < 780),
    "pages": (GOLD, lambda x, y, w, h: y >= 780),
    "cover": (GREEN, lambda x, y, w, h: 800 <= y < 930),
    "knot": (GREEN, lambda x, y, w, h: y >= 930),
}


def path_of(mask):
    contours, _ = cv2.findContours(mask.astype("uint8") * 255, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in contours:
        c = cv2.approxPolyDP(c, 0.8, True)[:, 0]
        if len(c) > 2:
            out.append("M" + "L".join(f"{x},{y}" for x, y in c) + "z")
    return "".join(out)


def cut(color, belongs):
    count, labels, stats, _ = cv2.connectedComponentsWithStats(MASKS[color].astype("uint8"), connectivity=8)
    keep = [i for i in range(1, count) if stats[i][4] > 30 and belongs(*stats[i][:4])]
    return np.isin(labels, keep)


shapes = {name: cut(*rule) for name, rule in PARTS.items()}
assert (sum(m.astype(int) for m in shapes.values()) <= 1).all(), "قطعة في أكثر من جزء"
missing = solid & ~np.any(list(shapes.values()), axis=0)
assert missing.sum() < 200, f"قطع لا تتبع أي جزء: {missing.sum()}"

half = lambda name, left: shapes[name] & ((np.arange(W) <= CX) == left)
fill = lambda name, color, mask, alpha=1: (
    f'<path android:name="{name}" android:fillColor="{color}" android:fillType="evenOdd"'
    f' android:fillAlpha="{alpha}" android:pathData="{path_of(mask)}"/>')
group = lambda name, body, px=CX, py=0.0, extra="": (
    f'<group android:name="{name}" android:pivotX="{px}" android:pivotY="{py}"{extra}>{body}</group>')

star_y, star_x = (float(v.mean()) for v in np.nonzero(shapes["star"]))

# القوس يُكشف: خط أبيض عريض فوقه (بلون القرص) ينسحب من الأسفل إلى القمة
arch = shapes["arch"]
middle = []
for y in range(20, 308, 8):
    xs = np.nonzero(arch[y, : W // 2 + 1])[0]
    if len(xs):
        middle.append((float(xs.mean()), y))
middle = middle[::-1] + [(CX, 26)]
cover_line = lambda flip: "M" + "L".join(f"{(2 * CX - x) if flip else x:.0f},{y}" for x, y in middle)
veil = lambda name, flip: (
    f'<path android:name="{name}" android:strokeColor="#FFFFFF" android:strokeWidth="52" android:strokeLineCap="square"'
    f' android:strokeLineJoin="round" android:pathData="{cover_line(flip)}"/>')

SIZE, DISC, RING = 720, 216, 230     # القماش 288dp، والظاهر منه دائرة 192dp
scale = 316 / H
art = "".join([
    fill("arch", GOLD, arch), veil("veilL", False), veil("veilR", True),
    group("starSpin", fill("star", GOLD, shapes["star"], 0), star_x, star_y, ' android:scaleX="0.3" android:scaleY="0.3"'),
    *(group(f"rise{n}", "".join(fill(p, PARTS[p][0], shapes[p], 0) for p in (f"word{n}", f"dots{n}") if p in shapes),
            extra=' android:translateY="60"') for n in (1, 2, 3)),
    *(group(f"book{side}", fill(f"pages{side}", GOLD, half("pages", left)) + fill(f"cover{side}", GREEN, half("cover", left)),
            CX, 938, ' android:scaleX="0"') for side, left in (("L", True), ("R", False))),
    group("knotPop", fill("knot", GREEN, shapes["knot"]), CX, 966, ' android:scaleX="0" android:scaleY="0"'),
])
circle = lambda r: f"M{SIZE / 2},{SIZE / 2 - r}a{r},{r} 0 1,1 0,{2 * r}a{r},{r} 0 1,1 0,{-2 * r}z"

EASE, OVER, LINEAR = ("@android:interpolator/" + n for n in ("fast_out_slow_in", "overshoot", "linear"))


def move(target, *steps):
    rows = "".join(
        f'<objectAnimator android:propertyName="{prop}" android:startOffset="{start}" android:duration="{ms}"'
        f' android:valueFrom="{a}" android:valueTo="{b}" android:valueType="floatType" android:interpolator="{how}"/>'
        for prop, start, ms, a, b, how in steps)
    return (f'<target android:name="{target}"><aapt:attr name="android:animation">'
            f'<set android:ordering="together">{rows}</set></aapt:attr></target>')


both = lambda start, ms, a, b, how: [(p, start, ms, a, b, how) for p in ("scaleX", "scaleY")]
rise = lambda n, start: [
    move(f"rise{n}", ("translateY", start, 330, 60, 0, EASE)),
    *(move(p, ("fillAlpha", start, 260, 0, 1, EASE)) for p in (f"word{n}", f"dots{n}") if p in shapes)]

moves = "".join([
    move("disc", *both(0, 320, 0.6, 1, EASE)),
    move("ring", ("trimPathEnd", 120, 880, 0, 1, EASE)),
    move("bookL", ("scaleX", 120, 380, 0, 1, EASE)), move("bookR", ("scaleX", 120, 380, 0, 1, EASE)),
    move("knotPop", *both(120, 240, 0, 1, EASE)),
    *rise(3, 300), *rise(2, 400), *rise(1, 500),
    move("veilL", ("trimPathStart", 480, 440, 0, 1, EASE)), move("veilR", ("trimPathStart", 480, 440, 0, 1, EASE)),
    move("star", ("fillAlpha", 640, 240, 0, 1, EASE)),
    # تكمل النجمة دورانًا بطيئًا ما دام الموقع يُحمَّل (أقصى انتظار 6 ثوانٍ)
    move("starSpin", *both(640, 360, 0.3, 1, OVER), ("rotation", 640, 5400, -90, 90, "@android:interpolator/decelerate_quad")),
])

OUT.parent.mkdir(exist_ok=True)
OUT.write_text(f"""<?xml version="1.0" encoding="utf-8"?>
<!-- مولّد من mobile/scripts/make-splash.py — لا يُعدَّل يدويًا -->
<animated-vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt">
<aapt:attr name="android:drawable">
<vector android:width="288dp" android:height="288dp" android:viewportWidth="{SIZE}" android:viewportHeight="{SIZE}">
<path android:name="ring" android:strokeColor="{GOLD}" android:strokeWidth="5" android:strokeLineCap="round" android:trimPathEnd="0" android:pathData="{circle(RING)}"/>
<group android:name="disc" android:pivotX="{SIZE / 2}" android:pivotY="{SIZE / 2}" android:scaleX="0.6" android:scaleY="0.6">
<path android:fillColor="#FFFFFF" android:pathData="{circle(DISC)}"/>
<group android:translateX="{(SIZE - W * scale) / 2:.2f}" android:translateY="{(SIZE - H * scale) / 2:.2f}" android:scaleX="{scale:.5f}" android:scaleY="{scale:.5f}">
{art}
</group></group></vector></aapt:attr>
{moves}
</animated-vector>
""", encoding="utf-8", newline="\n")
print("ok", OUT.stat().st_size, "bytes")
