#!/usr/bin/env python3
"""Generate launcher icons for Hongguoyuan Defense 3D."""
import math
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(ROOT, "res")

NAVY_TOP = (11, 34, 54, 255)
NAVY_BOTTOM = (6, 25, 39, 255)
GOLD_TOP = (247, 221, 154, 255)
GOLD_BOTTOM = (201, 146, 47, 255)
GOLD_DARK = (150, 102, 26, 255)
CREAM = (247, 236, 216, 255)


def cubic(p0, p1, p2, p3, steps=36):
    points = []
    for i in range(steps + 1):
        t = i / steps
        x = (1 - t) ** 3 * p0[0] + 3 * (1 - t) ** 2 * t * p1[0] + 3 * (1 - t) * t ** 2 * p2[0] + t ** 3 * p3[0]
        y = (1 - t) ** 3 * p0[1] + 3 * (1 - t) ** 2 * t * p1[1] + 3 * (1 - t) * t ** 2 * p2[1] + t ** 3 * p3[1]
        points.append((x, y))
    return points


def leaf_points(size):
    path = []
    path.append((50, 70))
    path += cubic((50, 70), (35, 62), (18, 52), (8, 35))
    path += cubic((8, 35), (20, 28), (33, 26), (43, 31))
    path += cubic((43, 31), (46, 34), (48, 38), (50, 40))
    path += cubic((50, 40), (52, 38), (54, 34), (57, 31))
    path += cubic((57, 31), (67, 26), (80, 28), (92, 35))
    path += cubic((92, 35), (82, 52), (65, 62), (50, 70))
    sx = size / 100.0
    return [(x * sx, y * sx) for x, y in path], sx


def vertical_gradient(size, top, bottom):
    grad = Image.new("RGBA", (1, size), (0, 0, 0, 0))
    px = grad.load()
    for y in range(size):
        t = y / max(1, size - 1)
        px[0, y] = (
            round(top[0] * (1 - t) + bottom[0] * t),
            round(top[1] * (1 - t) + bottom[1] * t),
            round(top[2] * (1 - t) + bottom[2] * t),
            255,
        )
    return grad.resize((size, size))


def draw_leaf_layer(size, leaf_scale=1.0):
    """Return an RGBA image with a centered ginkgo leaf."""
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    leaf_size = size * 0.84 * leaf_scale
    points, scale = leaf_points(leaf_size)
    # The leaf coordinate system is 100x100 with the visual bounds 7..93 X and
    # 37..88 Y. Center the fan in the canvas, leaving room for the stem.
    min_x = min(p[0] for p in points)
    max_x = max(p[0] for p in points)
    min_y = min(p[1] for p in points)
    max_y = max(p[1] for p in points)
    offset_x = (size - (max_x - min_x)) / 2 - min_x
    offset_y = (size - (max_y - min_y)) / 2 - min_y - size * 0.03
    points = [(x + offset_x, y + offset_y) for x, y in points]

    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    gradient = vertical_gradient(size, GOLD_TOP, GOLD_BOTTOM)
    layer.paste(gradient, (0, 0), mask)

    draw = ImageDraw.Draw(layer, "RGBA")
    # Stem
    stem_bottom = (50 * scale + offset_x, 91 * scale + offset_y)
    stem_top = (50 * scale + offset_x, 70 * scale + offset_y)
    draw.line([stem_top, stem_bottom], fill=GOLD_DARK, width=max(3, int(size * 0.016)))
    draw.ellipse(
        [stem_top[0] - size * 0.008, stem_top[1] - size * 0.008,
         stem_top[0] + size * 0.008, stem_top[1] + size * 0.008],
        fill=GOLD_DARK,
    )
    # Veins fan out from the stem top inside the cap
    edges = []
    left_tip = (8 * scale + offset_x, 35 * scale + offset_y)
    notch = (50 * scale + offset_x, 40 * scale + offset_y)
    right_tip = (92 * scale + offset_x, 35 * scale + offset_y)
    for i in range(7):
        t = (i + 0.5) / 7
        if t < 0.5:
            x = left_tip[0] + (notch[0] - left_tip[0]) * (t * 2)
            y = left_tip[1] + (notch[1] - left_tip[1]) * (t * 2)
        else:
            x = right_tip[0] + (notch[0] - right_tip[0]) * ((1 - t) * 2)
            y = right_tip[1] + (notch[1] - right_tip[1]) * ((1 - t) * 2)
        edges.append((x, y))
    for x, y in edges:
        draw.line([(50 * scale + offset_x, 64 * scale + offset_y), (x, y)],
                  fill=(139, 93, 22, 95), width=max(1, int(size * 0.0018)))
    # Outline
    draw.line(points + [points[0]], fill=GOLD_DARK, width=max(2, int(size * 0.003)))
    return layer


def legacy_icon(size):
    image = vertical_gradient(size, NAVY_TOP, NAVY_BOTTOM).convert("RGBA")
    draw = ImageDraw.Draw(image, "RGBA")
    # Thin gold ring
    ring = size * 0.385
    draw.ellipse(
        [size / 2 - ring, size / 2 - ring, size / 2 + ring, size / 2 + ring],
        outline=(232, 182, 76, 110),
        width=max(2, int(size * 0.004)),
    )
    image.alpha_composite(draw_leaf_layer(size, 0.92))
    return image


def foreground_icon(size):
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image, "RGBA")
    ring = size * 0.30
    draw.ellipse(
        [size / 2 - ring, size / 2 - ring, size / 2 + ring, size / 2 + ring],
        outline=(232, 182, 76, 80),
        width=max(2, int(size * 0.004)),
    )
    image.alpha_composite(draw_leaf_layer(size, 0.66))
    return image


def save_resized(image, path, size):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.resize((size, size), Image.LANCZOS).save(path, "PNG")


def main():
    legacy_base = legacy_icon(2048)
    foreground_base = foreground_icon(2048)
    densities = {
        "mdpi": 48,
        "hdpi": 72,
        "xhdpi": 96,
        "xxhdpi": 144,
        "xxxhdpi": 192,
    }
    foreground_sizes = {
        "mdpi": 108,
        "hdpi": 162,
        "xhdpi": 216,
        "xxhdpi": 324,
        "xxxhdpi": 432,
    }
    for name, size in densities.items():
        save_resized(legacy_base, os.path.join(RES, f"mipmap-{name}", "ic_launcher.png"), size)
    for name, size in foreground_sizes.items():
        save_resized(foreground_base, os.path.join(RES, f"mipmap-{name}", "ic_launcher_foreground.png"), size)
    # A 512px master for the README / store listing.
    save_resized(legacy_base, os.path.join(ROOT, "icon-512.png"), 512)
    print("icons written to", RES)


if __name__ == "__main__":
    main()
