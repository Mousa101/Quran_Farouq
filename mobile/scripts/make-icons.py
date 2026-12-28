"""يولّد أيقونات التطبيق وشاشة البداية من شعار الموقع (frontend/public/logo.png). يُشغَّل عند تغيير الشعار فقط."""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android/app/src/main/res"
logo = Image.open(ROOT.parent / "frontend/public/logo.png").convert("RGBA")


def fitted(size, ratio):
    """الشعار في وسط مربع شفاف، وأطول ضلع فيه = ratio من المربع."""
    art = logo.copy()
    box = round(size * ratio)
    scale = min(box / art.width, box / art.height)
    art = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(art, ((size - art.width) // 2, (size - art.height) // 2), art)
    return canvas


def on_white(size, ratio, shape):
    big = size * 4
    mask = Image.new("L", (big, big), 0)
    draw = ImageDraw.Draw(mask)
    if shape == "round":
        draw.ellipse((0, 0, big - 1, big - 1), fill=255)
    else:
        draw.rounded_rectangle((0, 0, big - 1, big - 1), radius=big // 5, fill=255)
    base = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    base.alpha_composite(fitted(size, ratio))
    base.putalpha(mask.resize((size, size), Image.LANCZOS))
    return base


for density, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
    out = RES / f"mipmap-{density}"
    on_white(px, 0.80, "square").save(out / "ic_launcher.png")
    on_white(px, 0.66, "round").save(out / "ic_launcher_round.png")
    # الأيقونة المتكيّفة 108dp والمرئي منها دائرة 66dp في الوسط
    fitted(px * 108 // 48, 0.56).save(out / "ic_launcher_foreground.png")

# شاشة البداية: الشعار داخل ثلثي الدائرة البيضاء التي يرسمها النظام
(RES / "drawable-xxhdpi").mkdir(exist_ok=True)
fitted(720, 0.52).save(RES / "drawable-xxhdpi/splash_logo.png")
print("ok")
