#!/usr/bin/env python3
"""Generate 512x512 TapTap achievement icons from existing game art."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "taptap-achievements"
OUT.mkdir(parents=True, exist_ok=True)

# display_id, source image, accent color, badge text
ITEMS = [
    ("first_win", "docs/images/screenshot-battle.png", "#e8b64c", "★"),
    ("ten_wins", "docs/images/screenshot-campaign.png", "#e8b64c", "10"),
    ("hundred_kills", "assets/image/thumbs/enemy-late.png", "#d98b5f", "100"),
    ("thousand_kills", "assets/image/thumbs/enemy-early.png", "#d98b5f", "1000"),
    ("no_leak", "assets/image/thumbs/tower-bell.png", "#63d18b", "0"),
    ("no_leak5", "assets/image/thumbs/tower-library.png", "#63d18b", "5"),
    ("all_heroes", "assets/image/heroes/senior.webp", "#e8b64c", "5"),
    ("all_towers", "assets/image/thumbs/tower-lab.png", "#7fb2c6", "7"),
    ("all_maps", "docs/images/screenshot-title.png", "#7fb2c6", "28"),
    ("hero_six", "assets/image/heroes/lab.webp", "#e8b64c", "6"),
    ("boss_phase", "assets/image/thumbs/enemy-boss.png", "#d08ad6", "3"),
    ("drone_hunter", "assets/image/thumbs/enemy-drone.png", "#7fb2c6", "20"),
    ("lab_master", "assets/image/thumbs/tower-lab.png", "#63d18b", "40"),
    ("all_legends", "assets/image/thumbs/enemy-graduation.png", "#e8b64c", "25"),
    ("boss_rush", "assets/image/thumbs/enemy-delayTrain.png", "#d98b5f", "★"),
    ("medic_hunter", "assets/image/thumbs/enemy-medic.png", "#63d18b", "10"),
    ("daily_one", "assets/image/thumbs/enemy-paper.png", "#7fb2c6", "1"),
    ("daily_streak7", "assets/image/thumbs/enemy-smog.png", "#7fb2c6", "7"),
    ("endless15", "assets/image/thumbs/enemy-bike.png", "#e8b64c", "15"),
    ("weekly_one", "assets/image/thumbs/enemy-train.png", "#7fb2c6", "1"),
    ("jammer_hunter", "assets/image/thumbs/enemy-jammer.png", "#a78bfa", "10"),
    ("speaker_hunter", "assets/image/thumbs/enemy-speaker.png", "#e0a35c", "10"),
    ("card_collector", "assets/image/thumbs/enemy-card.png", "#f0c75e", "20"),
    ("nightmare_win", "assets/image/thumbs/enemy-graduation.png", "#d08ad6", "★"),
    ("all_stars", "docs/images/hero-banner.jpg", "#e8b64c", "15"),
]

def hex_rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i+2], 16) for i in (0, 2, 4))

def gradient(size, top, bottom):
    image = Image.new("RGB", (size, size), bottom)
    draw = ImageDraw.Draw(image)
    for y in range(size):
        t = y / (size - 1)
        color = tuple(round(top[i] * (1 - t) + bottom[i] * t) for i in range(3))
        draw.line((0, y, size, y), fill=color)
    return image

def fit_square(path, size):
    image = Image.open(path).convert("RGBA")
    w, h = image.size
    side = min(w, h)
    image = image.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    return image.resize((size, size), Image.LANCZOS)

def make_icon(item):
    display_id, source, accent, badge = item
    accent_rgb = hex_rgb(accent)
    canvas = gradient(512, (8, 30, 48), (12, 42, 62)).convert("RGBA")
    draw = ImageDraw.Draw(canvas)
    # soft radial glow
    glow = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for radius in range(240, 0, -12):
        alpha = int(42 * (1 - radius / 260))
        gd.ellipse((256-radius, 256-radius, 256+radius, 256+radius), fill=(*accent_rgb, alpha))
    glow = glow.filter(ImageFilter.GaussianBlur(18))
    canvas.alpha_composite(glow)
    # inner plate
    draw.rounded_rectangle((52, 52, 460, 460), radius=78, fill=(10, 28, 43, 210), outline=(*accent_rgb, 110), width=3)
    art = fit_square(ROOT / source, 300)
    mask = Image.new("L", (300, 300), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 300, 300), radius=54, fill=255)
    canvas.paste(art, (106, 92), mask)
    # gold ring around art
    draw.rounded_rectangle((104, 90, 408, 394), radius=56, outline=(*accent_rgb, 230), width=4)
    # badge disk
    draw.ellipse((330, 330, 458, 458), fill=(8, 26, 40, 245), outline=(*accent_rgb, 255), width=4)
    try:
        from PIL import ImageFont
        font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 44 if len(badge) <= 2 else 34)
    except Exception:
        font = None
    bbox = draw.textbbox((0, 0), badge, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text((394 - tw / 2, 394 - th / 2 - 2), badge, font=font, fill=(*accent_rgb, 255))
    # corner stars
    for i in range(3):
        x = 84 + i * 26
        draw.ellipse((x, 436, x + 10, 446), fill=(*accent_rgb, 180))
    canvas.convert("RGB").save(OUT / f"{display_id}.png", "PNG", optimize=True)
    return OUT / f"{display_id}.png"

for item in ITEMS:
    print(make_icon(item))
