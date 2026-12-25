#!/usr/bin/env python3
"""
Generate the native iOS launch screen artwork (2732 x 2732 px) for SayItForMe.

Brand stack (top -> bottom), faithful to the web splash in index.html:
  1. Caveat 700 handwritten orange slogan "Say what I / really mean."
  2. gold + ink double underline strokes
  3. glossy open-mouth highlight artwork (public/splash-mouth.png)
  4. "SayItForMe" black title in Inter 900

Background is the oat-cream #FAF7F2 so the native launch image blends into the
web splash on the first frame (no white flash on cold start).

Fonts (both SIL OFL 1.1, stored locally under scripts/fonts/):
  - Caveat-Variable.ttf  (rendered at wght=700)
  - Inter-Variable.ttf   (rendered at wght=900, opsz=32)

Usage:  python scripts/generate-splash.py
Writes: ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732*.png
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = ROOT / "scripts" / "fonts"
MOUTH_PATH = ROOT / "public" / "splash-mouth.png"
OUT_DIR = ROOT / "ios" / "App" / "App" / "Assets.xcassets" / "Splash.imageset"
OUT_FILES = (
    "splash-2732x2732.png",
    "splash-2732x2732-1.png",
    "splash-2732x2732-2.png",
)

BG = (0xFA, 0xF7, 0xF2)       # #FAF7F2 oat cream
ORANGE = (0xEA, 0x58, 0x0C)   # #EA580C slogan
YELLOW = (0xFA, 0xCC, 0x15)   # #FACC15 underline (gold)
INK = (0x0F, 0x17, 0x2A)      # #0F172A ink / title

# Logical canvas is 1366 x 1366 pt (storyboard "Splash"), exported at 2x = 2732 px.
# Web CSS px are mapped at 1 CSS px = 4 image px so the native artwork matches the
# on-screen size of the HTML splash on a 375pt-wide phone.
S = 4
CANVAS = 2732
SS = 2  # supersample factor for crisp strokes, downsampled with LANCZOS
W = CANVAS * SS

CENTER_X = CANVAS // 2
CENTER_Y = 1200  # nudged upward like the web splash (extra bottom breathing room)


def px(value: float) -> int:
    return int(round(value * S * SS))


def cubic(p0, p1, p2, p3, steps=240):
    pts = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1 - t
        x = (mt**3) * p0[0] + 3 * (mt**2) * t * p1[0] + 3 * mt * (t**2) * p2[0] + (t**3) * p3[0]
        y = (mt**3) * p0[1] + 3 * (mt**2) * t * p1[1] + 3 * mt * (t**2) * p2[1] + (t**3) * p3[1]
        pts.append((x, y))
    return pts


def draw_round_stroke(draw, pts, width, color):
    """Polyline with round caps + round joins (matches SVG stroke-linecap/linejoin round)."""
    r = width / 2
    draw.line(pts, fill=color, width=int(round(width)), joint="curve")
    for x, y in (pts[0], pts[-1]):
        draw.ellipse((x - r, y - r, x + r, y + r), fill=color)


def load_font(path, size, axes):
    font = ImageFont.truetype(str(path), size)
    try:
        font.set_variation_by_axes(axes)
    except Exception as exc:  # pragma: no cover - Pillow without variation support
        raise SystemExit(f"Variable font axes unsupported for {path}: {exc}")
    return font


def build():
    caveat = load_font(FONT_DIR / "Caveat-Variable.ttf", px(40), [700])
    # Inter variable axes order: [Optical size, Weight]
    inter = load_font(FONT_DIR / "Inter-Variable.ttf", px(28), [32, 900])

    # ---- text metrics (drawn at supersampled scale) ----
    slogan_lines = ["Say what I", "really mean."]
    line_h = px(40 * 1.04)

    # Underline SVG box: viewBox 198 x 24, CSS margin 7px top / 10px bottom.
    underline_w, underline_h = px(198), px(24)
    underline_top = px(7)
    underline_bottom = px(10)

    # Mouth box: 172 CSS px, CSS margin-bottom 22px.
    mouth_size = px(172)
    mouth_gap_bottom = px(22)

    # Title: CSS margin-top 2px, line-height 1.1.
    title_margin_top = px(2)
    title_line_h = px(28 * 1.1)

    slogan_ink_top, slogan_ink_bottom = None, None
    for i, line in enumerate(slogan_lines):
        box = caveat.getbbox(line)
        top = i * line_h + box[1]
        bottom = i * line_h + box[3]
        slogan_ink_top = top if slogan_ink_top is None else min(slogan_ink_top, top)
        slogan_ink_bottom = bottom if slogan_ink_bottom is None else max(slogan_ink_bottom, bottom)

    title_box = inter.getbbox("SayItForMe")

    content_h = (
        (slogan_ink_bottom - slogan_ink_top)
        + (underline_top + underline_h + underline_bottom)
        + mouth_size
        + mouth_gap_bottom
        + title_margin_top
        + title_line_h
    )
    cx = CENTER_X * SS
    cy = CENTER_Y * SS
    top = cy - content_h // 2

    canvas = Image.new("RGB", (W, W), BG)
    draw = ImageDraw.Draw(canvas)

    # ---- 1. Caveat 700 orange slogan ----
    cursor = top
    slogan_y = cursor - slogan_ink_top
    for i, line in enumerate(slogan_lines):
        draw.text(
            (cx, slogan_y + i * line_h),
            line,
            font=caveat,
            fill=ORANGE,
            anchor="ma",
        )
    cursor += slogan_ink_bottom - slogan_ink_top

    # ---- 2. gold + ink double underline ----
    cursor += underline_top
    u_left = cx - underline_w // 2
    u_top = cursor
    ox, oy, k = u_left, u_top, S * SS

    yellow_pts = cubic((6, 10), (52, 3.5), (130, 3.5), (192, 8.5))
    ink_pts = cubic((40, 18.5), (78, 15), (120, 14.5), (158, 16.8))
    draw_round_stroke(
        draw,
        [(ox + x * k, oy + y * k) for x, y in yellow_pts],
        width=5.6 * k,
        color=YELLOW,
    )
    draw_round_stroke(
        draw,
        [(ox + x * k, oy + y * k) for x, y in ink_pts],
        width=3.4 * k,
        color=INK,
    )
    cursor += underline_h + underline_bottom

    # ---- 3. glossy highlight mouth ----
    mouth = Image.open(MOUTH_PATH).convert("RGBA").resize((mouth_size, mouth_size), Image.LANCZOS)
    canvas.paste(mouth, (cx - mouth_size // 2, cursor), mouth)
    cursor += mouth_size + mouth_gap_bottom

    # ---- 4. SayItForMe title ----
    cursor += title_margin_top
    # Vertically centre the title's ink inside its CSS line box.
    title_y = cursor + (title_line_h - (title_box[3] - title_box[1])) // 2 - title_box[1]
    draw.text((cx, title_y), "SayItForMe", font=inter, fill=INK, anchor="ma")

    final = canvas.resize((CANVAS, CANVAS), Image.LANCZOS).convert("RGB")

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name in OUT_FILES:
        final.save(OUT_DIR / name, format="PNG", optimize=True)
        print(f"wrote {OUT_DIR / name} ({final.size[0]}x{final.size[1]})")


if __name__ == "__main__":
    build()
