# -*- coding: utf-8 -*-
"""
LIFE PACK — Series 01 pack asset builder.

Takes the supplied holographic foil pack reference and produces a production
pack kit in the same visual language:
  - front.png   : sealed pack, transparent, 1130x1848 (0.611 aspect)
  - opened.png  : torn-open pack, same canvas
  - back.png    : pack back with 8-slot lineup label
  - ink.png     : black print layer for the management 3D tear stage, 1200x1739
  - foil.png    : clean foil texture for the management 3D tear stage
  - norm_*.png  : 565x924 versions used by the mobile app
  - preview.png : presentation board
"""

from __future__ import annotations

import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path(r"D:\myProject\抽卡项目\pack-design")
REF = ROOT / "reference.webp"

INKFONT = r"C:\Windows\Fonts\Inkfree.ttf"
KAIFONT = r"C:\Windows\Fonts\simkai.ttf"
SANS = r"C:\Windows\Fonts\segoeui.ttf"
SANSB = r"C:\Windows\Fonts\segoeuib.ttf"

PACK_BBOX = (166, 75, 1157, 1693)          # sealed pack incl. crimp
FRONT_SIZE = (1130, 1848)                   # 0.6115, matches mobile 565x924
STAGE_INK_SIZE = (1200, 1739)               # 0.69, matches management stage

BLACK = (17, 17, 19)
INK = (17, 17, 19, 236)


def f(path: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(path, size)


def text_width(draw: ImageDraw.ImageDraw, text: str, font, spacing: float = 0.0) -> float:
    if not text:
        return 0.0
    return sum(draw.textlength(ch, font=font) for ch in text) + spacing * (len(text) - 1)


def draw_spaced(
    draw: ImageDraw.ImageDraw,
    xy: tuple[float, float],
    text: str,
    font,
    fill,
    spacing: float = 0.0,
) -> float:
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + spacing
    return x


def rounded_panel(
    base: Image.Image,
    box: tuple[int, int, int, int],
    radius: int,
    fill,
    outline=None,
    width: int = 2,
) -> Image.Image:
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)
    base.alpha_composite(layer)
    return base


def drop_shadow(shape: Image.Image, blur: int = 28, opacity: int = 120) -> Image.Image:
    """Return a soft shadow layer for an RGBA object."""
    a = shape.getchannel("A").filter(ImageFilter.GaussianBlur(blur))
    shadow = Image.new("RGBA", shape.size, (0, 0, 0, 0))
    black = Image.new("RGBA", shape.size, (0, 0, 0, opacity))
    shadow.paste(black, (0, 0), a)
    return shadow


def pack_mask(alpha: np.ndarray) -> np.ndarray:
    return alpha > 200


def make_ink_layer(pack: Image.Image) -> Image.Image:
    """Full-canvas transparent layer containing only the black print."""
    arr = np.array(pack).astype(np.float32)
    rgb = arr[..., :3]
    alpha = arr[..., 3]
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]

    # The black ink is much darker than the foil. Keep only opaque pack pixels.
    mask = (alpha > 200) & (lum < 108)
    a = np.clip((118.0 - lum) / 55.0, 0.0, 1.0) * 255.0
    a = np.where(mask, a, 0.0)

    out = np.zeros_like(arr)
    out[..., 0] = 14
    out[..., 1] = 14
    out[..., 2] = 16
    out[..., 3] = a
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def make_clean_foil(pack: Image.Image, ink_layer: Image.Image) -> Image.Image:
    """Diffusion-inpaint the ink away, then put foil grain back into the patch."""
    arr = np.array(pack).astype(np.float32)
    alpha = arr[..., 3]
    lum = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
    # Remove all printed matter (ink, faint doodles, tiny copy) inside the
    # printed area before reusing the foil on the pack back. The outer foil
    # (crimp, edges) stays untouched so the back still reads as real foil.
    yy, xx = np.mgrid[0 : pack.height, 0 : pack.width]
    printed_area = (xx >= 40) & (xx <= 950) & (yy >= 140) & (yy <= 1560)
    mask = (alpha > 200) & (lum < 210) & printed_area
    mask_img = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(13))
    mask = np.array(mask_img) > 0

    # Median foil color fills the hole before diffusion so no black bleeds in.
    valid = (alpha > 200) & (~mask)
    med = np.median(arr[valid][:, :3], axis=0)
    filled = arr.copy()
    filled[mask] = np.concatenate([med, [255.0]])

    # Diffuse the surrounding foil into the print area; the result is a calm,
    # soft-focus foil that suits the back panel and never ghosts the artwork.
    for _ in range(28):
        blurred = np.array(
            Image.fromarray(filled.astype(np.uint8), "RGBA").filter(ImageFilter.GaussianBlur(6))
        ).astype(np.float32)
        filled[mask, :3] = blurred[mask, :3]

    clean = filled.copy()
    # Re-inject high-frequency foil detail from a shifted *clean* copy; never
    # from the original, or the removed ink would ghost back in at 28%.
    shifted = np.roll(clean, (19, 27), axis=(0, 1))
    clean[mask, :3] = clean[mask, :3] * 0.82 + shifted[mask, :3] * 0.18
    clean[..., 3] = alpha
    return Image.fromarray(np.clip(clean, 0, 255).astype(np.uint8), "RGBA")


def add_series_header(img: Image.Image) -> None:
    d = ImageDraw.Draw(img)
    w, h = img.size
    margin = int(w * 0.072)
    y = int(h * 0.057)

    fs = f(INKFONT, int(w * 0.0265))
    fcn = f(KAIFONT, int(w * 0.0235))
    fsn = f(INKFONT, int(w * 0.0265))

    x = margin
    draw_spaced(d, (x, y), "SERIES 01", fs, INK, 2)
    x += text_width(d, "SERIES 01", fs, 2) + int(w * 0.012)
    d.ellipse((x, y + int(w * 0.0125), x + int(w * 0.006), y + int(w * 0.0185)), fill=INK)
    x += int(w * 0.013)
    d.text((x, y - 1), "森林午后", font=fcn, fill=INK)

    serial = "NO.03"
    sw = text_width(d, serial, fsn, 2)
    draw_spaced(d, (w - margin - sw, y), serial, fsn, INK, 2)

    # perforation + tiny instruction
    fy = int(h * 0.0915)
    fh = f(KAIFONT, int(w * 0.0175))
    d.text((margin, fy - int(w * 0.030)), "沿虚线撕开", font=fh, fill=(17, 17, 19, 190))
    x = margin
    end = w - margin
    dash, gap = int(w * 0.014), int(w * 0.010)
    while x < end:
        d.line((x, fy, min(x + dash, end), fy), fill=(17, 17, 19, 165), width=max(1, int(w * 0.0018)))
        x += dash + gap

    # Small registration marks at the crimp, like a real printed foil pack.
    rm = int(w * 0.004)
    d.ellipse((margin - rm, int(h * 0.0405) - rm, margin + rm, int(h * 0.0405) + rm), fill=(17, 17, 19, 190))
    d.ellipse((w - margin - rm, int(h * 0.0405) - rm, w - margin + rm, int(h * 0.0405) + rm), fill=(17, 17, 19, 190))


def make_front(pack: Image.Image, clean_foil_resized: Image.Image) -> Image.Image:
    # Use the original pack (with its real ink) as the front; the supplied art is the anchor.
    front = pack.resize(FRONT_SIZE, Image.LANCZOS)
    add_series_header(front)
    return front


def make_back(clean_foil: Image.Image, ink_layer: Image.Image) -> Image.Image:
    w, h = FRONT_SIZE
    foil = clean_foil.resize((w, h), Image.LANCZOS)
    foil = ImageEnhance.Color(foil).enhance(1.12)
    foil = ImageEnhance.Contrast(foil).enhance(1.05)
    foil = ImageEnhance.Brightness(foil).enhance(1.01)
    foil = ImageEnhance.Sharpness(foil).enhance(1.15)

    back = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    # Silver base so transparent foil corners still read as a pack.
    base = Image.new("RGBA", (w, h), (216, 220, 231, 255))
    back.alpha_composite(base)
    back.alpha_composite(foil)

    # Crimp ridges top / bottom.
    d = ImageDraw.Draw(back)
    crimp = int(h * 0.055)
    for yy, flip in ((0, 1), (h - crimp, -1)):
        band = Image.new("RGBA", (w, crimp), (0, 0, 0, 0))
        bd = ImageDraw.Draw(band)
        bd.rectangle((0, 0, w, crimp), fill=(210, 214, 225, 235))
        for x in range(0, w, max(4, w // 190)):
            bd.line((x, 0, x, crimp), fill=(120, 126, 140, 120), width=1)
            bd.line((x + 2, 0, x + 2, crimp), fill=(255, 255, 255, 120), width=1)
        bd.line((0, 1 if flip > 0 else crimp - 2, w, 1 if flip > 0 else crimp - 2), fill=(90, 96, 110, 170), width=2)
        back.alpha_composite(band, (0, yy))

    # Logo from the original ink layer.
    logo = ink_layer.crop((90, 360, 900, 900))
    bbox = logo.getchannel("A").getbbox()
    if bbox:
        logo = logo.crop(bbox)
    lw = int(w * 0.30)
    logo = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
    back.alpha_composite(logo, ((w - logo.width) // 2, int(h * 0.075)))

    d = ImageDraw.Draw(back)
    fcn = f(KAIFONT, int(w * 0.031))
    d.text((w // 2, int(h * 0.205)), "SERIES 01 · 森林午后", font=fcn, fill=INK, anchor="ma")

    # Translucent lineup label (the "sticker" on the back of a real foil pack).
    panel = (int(w * 0.062), int(h * 0.285), int(w * 0.938), int(h * 0.775))
    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle(panel, radius=int(w * 0.026), fill=(0, 0, 0, 90))
    back.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(18)))
    rounded_panel(back, panel, int(w * 0.026), (255, 251, 242, 206), (32, 32, 34, 80), 2)

    d = ImageDraw.Draw(back)
    fh = f(KAIFONT, int(w * 0.030))
    d.text((w // 2, int(h * 0.315)), "全 8 款 · 含 1 款隐藏", font=fh, fill=INK, anchor="ma")

    # 8-slot lineup.
    cols, rows = 4, 2
    gap = int(w * 0.023)
    slot_w = int((panel[2] - panel[0] - gap * (cols + 1)) / cols)
    slot_h = int(h * 0.145)
    start_x = panel[0] + gap
    start_y = int(h * 0.355)
    fnum = f(INKFONT, int(w * 0.024))
    fq = f(SANSB, int(w * 0.055))
    for i in range(8):
        r, c = divmod(i, cols)
        x = start_x + c * (slot_w + gap)
        y = start_y + r * (slot_h + gap)
        hidden = i == 7
        fill = (24, 24, 26, 16) if hidden else (255, 255, 255, 120)
        outline = (30, 30, 32, 100) if not hidden else (30, 30, 32, 140)
        rounded_panel(back, (x, y, x + slot_w, y + slot_h), int(w * 0.012), fill, outline, 2)
        d = ImageDraw.Draw(back)
        d.text((x + int(w * 0.012), y + int(w * 0.010)), f"{i + 1:02d}", font=fnum, fill=(17, 17, 19, 200))
        if hidden:
            d.text((x + slot_w // 2, y + slot_h // 2), "?", font=fq, fill=(17, 17, 19, 220), anchor="mm")
            d.text((x + slot_w // 2, y + slot_h - int(w * 0.018)), "隐藏款", font=f(KAIFONT, int(w * 0.018)), fill=(17, 17, 19, 190), anchor="ms")
        else:
            # Abstract card silhouette: a small foil star.
            cx, cy = x + slot_w // 2, y + slot_h // 2
            rr = int(w * 0.017)
            pts = []
            for k in range(10):
                ang = -math.pi / 2 + k * math.pi / 5
                rad = rr if k % 2 == 0 else rr * 0.42
                pts.append((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad))
            d.polygon(pts, fill=(17, 17, 19, 120))

    d = ImageDraw.Draw(back)
    fstory = f(KAIFONT, int(w * 0.022))
    d.text((w // 2, int(h * 0.703)), "在森林的缝隙里，收集 8 个慢下来的瞬间。", font=fstory, fill=(17, 17, 19, 205), anchor="ma")
    fsmall = f(KAIFONT, int(w * 0.021))
    d.text((w // 2, int(h * 0.800)), "内含 1 张奇遇卡 · 随机封装", font=fsmall, fill=INK, anchor="ma")

    fcode = f(INKFONT, int(w * 0.027))
    draw_spaced(d, (w // 2 - text_width(d, "LPP-0001", fcode, 2) / 2, int(h * 0.842)), "LPP-0001", fcode, INK, 2)

    # Barcode block.
    bx, by, bw, bh = int(w * 0.375), int(h * 0.888), int(w * 0.25), int(h * 0.026)
    d.rectangle((bx, by, bx + bw, by + bh), fill=(255, 253, 247, 235), outline=(17, 17, 19, 120), width=1)
    random.seed(7)
    x = bx + 6
    while x < bx + bw - 6:
        ww = random.choice((1, 1, 2, 3))
        d.rectangle((x, by + 5, x + ww, by + bh - 5), fill=(17, 17, 19, 220))
        x += ww + random.choice((2, 3, 4))
    d.text((w // 2, int(h * 0.930)), "LIFE PACK · MADE FOR SMALL ADVENTURES", font=f(SANS, int(w * 0.0125)), fill=(17, 17, 19, 170), anchor="ma")
    return back


def make_opened(front: Image.Image) -> Image.Image:
    w, h = front.size
    opened = front.copy()
    random.seed(11)
    cut_base = int(h * 0.086)
    x = 0
    edge = []
    while x <= w:
        y = cut_base + random.randint(-13, 13)
        edge.append((x, y))
        x += random.randint(14, 28)
    # Keep the pack body below the tear, drop the crimp + tear strip above it.
    pts = [(0, h), (w, h)] + list(reversed(edge))
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    opened.putalpha(ImageChops.multiply(opened.getchannel("A"), mask))

    d = ImageDraw.Draw(opened)
    # Silver inner lip and shadow along the tear.
    d.line(edge, fill=(247, 248, 252, 255), width=max(3, int(w * 0.006)), joint="curve")
    d.line([(x, y + max(3, int(w * 0.006))) for x, y in edge], fill=(62, 64, 72, 160), width=max(2, int(w * 0.003)), joint="curve")
    d.line([(x, y + max(6, int(w * 0.009))) for x, y in edge], fill=(0, 0, 0, 55), width=max(4, int(w * 0.008)), joint="curve")

    # Soft shadow under the cut.
    sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.line([(x, y + 12) for x, y in edge], fill=(0, 0, 0, 120), width=int(h * 0.02), joint="curve")
    sh = sh.filter(ImageFilter.GaussianBlur(10))
    # keep shadow only on the pack body
    body_mask = Image.new("L", (w, h), 0)
    bd = ImageDraw.Draw(body_mask)
    bd.polygon([(0, cut_base + 20), (w, cut_base + 20), (w, h), (0, h)], fill=255)
    opened.alpha_composite(Image.composite(sh, Image.new("RGBA", (w, h), (0, 0, 0, 0)), body_mask))
    return opened


def make_stage_assets(clean_foil: Image.Image, ink_layer: Image.Image) -> tuple[Image.Image, Image.Image]:
    sw, sh = STAGE_INK_SIZE
    # Original pack content resized to the stage's 0.69 pack, centered with foil margins.
    content_h = sh
    content_w = int(content_h * (PACK_BBOX[2] - PACK_BBOX[0]) / (PACK_BBOX[3] - PACK_BBOX[1]))
    content_w = min(content_w, sw)
    foil_content = clean_foil.resize((content_w, content_h), Image.LANCZOS)
    ink_content = ink_layer.resize((content_w, content_h), Image.LANCZOS)

    foil = Image.new("RGBA", (sw, sh), (214, 218, 230, 255))
    # Full-canvas silver base with a soft vertical light.
    grad = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grad)
    for y in range(sh):
        t = y / sh
        v = int(214 + 22 * math.sin(t * math.pi))
        gd.line((0, y, sw, y), fill=(v, v + 3, v + 12, 255))
    foil.alpha_composite(grad)
    foil.alpha_composite(foil_content, ((sw - content_w) // 2, 0))

    ink = Image.new("RGBA", (sw, sh), (0, 0, 0, 0))
    ink.alpha_composite(ink_content, ((sw - content_w) // 2, 0))
    return foil, ink


def presentation(front: Image.Image, back: Image.Image, opened: Image.Image) -> None:
    W, H = 2400, 1600
    canvas = Image.new("RGBA", (W, H), (12, 13, 18, 255))
    d = ImageDraw.Draw(canvas)
    for y in range(H):
        t = y / H
        v = int(14 + 10 * t)
        d.line((0, y, W, y), fill=(v, v + 1, v + 6, 255))

    items = [("SEALED / 正面", front), ("BACK / 背面", back), ("OPENED / 已拆开", opened)]
    x = 120
    for label, im in items:
        ih = 1200
        iw = int(im.width * ih / im.height)
        im2 = im.resize((iw, ih), Image.LANCZOS)
        shadow = drop_shadow(im2, 30, 150)
        canvas.alpha_composite(shadow, (x + 14, 150 + 18))
        canvas.alpha_composite(im2, (x, 150))
        d.text((x, 1390), label, font=f(KAIFONT, 30), fill=(235, 238, 245, 255))
        d.text((x, 1430), "LIFE PACK · SERIES 01", font=f(SANS, 20), fill=(150, 158, 175, 255))
        x += iw + 90

    d.text((120, 60), "LIFE PACK / 森林午后 — 卡包资产优化", font=f(KAIFONT, 46), fill=(245, 246, 250, 255))
    d.text((122, 120), "银箔 + 黑色手绘 + 系列编号 + 易撕线 + 背面色卡图鉴", font=f(KAIFONT, 22), fill=(160, 168, 184, 255))
    canvas.convert("RGB").save(ROOT / "preview.png", quality=95)


def main() -> None:
    ref = Image.open(REF).convert("RGBA")
    pack = ref.crop(PACK_BBOX)
    ink_layer = make_ink_layer(pack)
    clean_foil = make_clean_foil(pack, ink_layer)

    front = make_front(pack, clean_foil.resize(FRONT_SIZE, Image.LANCZOS))
    back = make_back(clean_foil, ink_layer)
    opened = make_opened(front)
    foil_stage, ink_stage = make_stage_assets(clean_foil, ink_layer)

    front.save(ROOT / "front.png")
    back.save(ROOT / "back.png")
    opened.save(ROOT / "opened.png")
    ink_layer.resize(FRONT_SIZE, Image.LANCZOS).save(ROOT / "ink_preview.png")
    foil_stage.save(ROOT / "foil.png")
    ink_stage.save(ROOT / "ink.png")

    # Mobile normalized assets (565x924) — same names the app already uses.
    front.resize((565, 924), Image.LANCZOS).save(ROOT / "pack_sealed_norm.png")
    opened.resize((565, 924), Image.LANCZOS).save(ROOT / "pack_opened_norm.png")
    front.resize((682, 1115), Image.LANCZOS).save(ROOT / "pack_sealed.png")
    opened.resize((682, 1115), Image.LANCZOS).save(ROOT / "pack_opened.png")

    presentation(front, back, opened)

    # Detail crops for inspection.
    front.crop((0, 0, 1130, 360)).save(ROOT / "detail_top.png")
    front.crop((0, 1450, 1130, 1848)).save(ROOT / "detail_bottom.png")

    print("built:", [p.name for p in sorted(ROOT.glob("*.png"))])


if __name__ == "__main__":
    main()
