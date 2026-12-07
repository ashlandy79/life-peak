#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
LIFE PACK 批量生图 Prompt 生成 + 自动拆层 (bg / subject / structure) + 一键导入 managment 工具
兼容 Python 3.8+，零强制重型依赖（仅需 Pillow；若安装 rembg / opencv-python 会自动启用高精度 AI 抠图与修补）。

用法示例:
  1) 从 CSV 导出标准 3:4 安全区 AI 绘图提示词:
     python managment/scripts/batch_split_and_import.py prompts --csv docs/card_collection_template.csv --out batch_out/prompts.txt

  2) 将现成 AI 工具生成的整图批量拆分为 background.png + subject.png + structure.png (统一 1080x1440):
     python managment/scripts/batch_split_and_import.py split --input batch_raw/ --out batch_layers/

  3) 将 CSV 文案 + 拆层结果 (兼容本工具输出或 sz-split-image 精拆目录) 一键批量导入 managment 制作台:
     python managment/scripts/batch_split_and_import.py import --csv docs/card_collection_template.csv --layers batch_layers/ --api http://localhost:3001 --mode overwrite
"""

import argparse
import base64
import csv
import io
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

try:
    from PIL import Image, ImageChops, ImageFilter, ImageOps
except ImportError:
    print("[ERROR] 缺少 Pillow 依赖，请先执行: pip install pillow", file=sys.stderr)
    sys.exit(1)

# 可选高精度引擎检测
try:
    import rembg  # type: ignore
    HAS_REMBG = True
except Exception:
    HAS_REMBG = False

try:
    import cv2  # type: ignore
    import numpy as np  # type: ignore
    HAS_CV2 = True
except Exception:
    HAS_CV2 = False


TARGET_SIZE = (1080, 1440)  # 3:4 母版尺寸
CARD_CODE_RE = re.compile(r"(LP-\d+)", re.IGNORECASE)


def read_csv_rows(csv_path: Path):
    with open(csv_path, "r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        rows = []
        for row in reader:
            cleaned = {k.strip(): (v.strip() if isinstance(v, str) else "") for k, v in row.items() if k}
            if any(cleaned.values()):
                rows.append(cleaned)
        return rows


def normalize_to_3x4(img: Image.Image, target_size=TARGET_SIZE) -> Image.Image:
    """等比居中裁切并高质量缩放至 1080x1440 (3:4)"""
    rgb_or_rgba = img.convert("RGBA")
    resampling = getattr(Image, "Resampling", Image).LANCZOS
    return ImageOps.fit(rgb_or_rgba, target_size, method=resampling, centering=(0.5, 0.5))


def extract_subject_mask_pil_fallback(rgba_img: Image.Image) -> Image.Image:
    """
    纯 Pillow 零依赖兜底主体抠图：
    通过四角背景采样 + 边缘色彩距离 + 中心安全区先验提取主体 Alpha 遮罩。
    （若需复杂实景照片级精拆，建议安装 `pip install rembg onnxruntime` 或使用 `sz-split-image` 技能）
    """
    w, h = rgba_img.size
    small_w, small_h = 270, 360
    small = rgba_img.convert("RGB").resize((small_w, small_h), getattr(Image, "Resampling", Image).BILINEAR)
    px = small.load()

    # 采集边框 4 条边作为背景颜色参考样本
    border_samples = []
    for x in range(0, small_w, 4):
        border_samples.append(px[x, 2])
        border_samples.append(px[x, small_h - 3])
    for y in range(0, small_h, 4):
        border_samples.append(px[2, y])
        border_samples.append(px[small_w - 3, y])

    avg_r = sum(c[0] for c in border_samples) / len(border_samples)
    avg_g = sum(c[1] for c in border_samples) / len(border_samples)
    avg_b = sum(c[2] for c in border_samples) / len(border_samples)

    # 计算颜色差异图 + 中上部安全区权重 (22% ~ 72% 垂直区间)
    mask_small = Image.new("L", (small_w, small_h), 0)
    mpx = mask_small.load()
    cx, cy = small_w * 0.5, small_h * 0.44
    rx, ry = small_w * 0.38, small_h * 0.34

    for y in range(small_h):
        for x in range(small_w):
            r, g, b = px[x, y]
            color_dist = ((r - avg_r) ** 2 + (g - avg_g) ** 2 + (b - avg_b) ** 2) ** 0.5
            ellip = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            # 中心区域阈值更宽松，边缘区域更严格防止背景粘连
            spatial_bonus = max(0.0, 1.0 - ellip * 0.65) * 48.0
            score = color_dist + spatial_bonus
            if ellip > 1.85:
                mpx[x, y] = 0
            elif score > 78:
                mpx[x, y] = 255
            elif score > 52:
                mpx[x, y] = int((score - 52) / 26.0 * 255)
            else:
                mpx[x, y] = 0

    mask_small = mask_small.filter(ImageFilter.MedianFilter(size=5))
    mask_small = mask_small.filter(ImageFilter.GaussianBlur(radius=1.5))
    resampling = getattr(Image, "Resampling", Image).BICUBIC
    return mask_small.resize((w, h), resampling)


def extract_subject_rgba(norm_rgba: Image.Image):
    """返回 (subject_rgba, alpha_mask_L, engine_name)"""
    if HAS_REMBG:
        buf = io.BytesIO()
        norm_rgba.save(buf, format="PNG")
        out_bytes = rembg.remove(buf.getvalue())
        sub = Image.open(io.BytesIO(out_bytes)).convert("RGBA")
        if sub.size != norm_rgba.size:
            sub = sub.resize(norm_rgba.size, getattr(Image, "Resampling", Image).LANCZOS)
        # 严格保留 100% 原始 RGB 像素，仅使用 rembg 的 Alpha 通道
        alpha = sub.split()[3]
        preserved = norm_rgba.copy()
        preserved.putalpha(alpha)
        return preserved, alpha, "rembg"

    alpha = extract_subject_mask_pil_fallback(norm_rgba)
    preserved = norm_rgba.copy()
    preserved.putalpha(alpha)
    return preserved, alpha, "pillow-fallback"


def reconstruct_clean_background(norm_rgba: Image.Image, alpha_mask: Image.Image) -> Image.Image:
    """抹除主体区域并修补背景空洞，避免 2.5D 视差倾斜时露出黑边/重影"""
    rgb = norm_rgba.convert("RGB")
    if HAS_CV2:
        img_np = np.array(rgb)
        mask_np = (np.array(alpha_mask) > 20).astype(np.uint8) * 255
        kernel = np.ones((15, 15), np.uint8)
        dilated = cv2.dilate(mask_np, kernel, iterations=1)
        inpainted = cv2.inpaint(img_np, dilated, inpaintRadius=12, flags=cv2.INPAINT_TELEA)
        return Image.fromarray(inpainted)

    # 纯 Pillow 多尺度高斯扩散修补（无空洞、柔和过渡，适配 2.5D 景深背景）
    dilated_mask = alpha_mask.filter(ImageFilter.MaxFilter(size=15)).filter(ImageFilter.GaussianBlur(radius=8))
    blur_wide = rgb.filter(ImageFilter.GaussianBlur(radius=42))
    blur_mid = rgb.filter(ImageFilter.GaussianBlur(radius=18))
    # 先用宽柔化填充主体区，再做一层中柔化衔接边缘
    step1 = Image.composite(blur_wide, rgb, dilated_mask)
    step2 = step1.filter(ImageFilter.GaussianBlur(radius=10))
    final_bg = Image.composite(step2, rgb, dilated_mask)
    return final_bg


def generate_structure_glow_layer(subject_rgba: Image.Image) -> Image.Image:
    """从主体提取透明白线结构发光层 (structure.png)，驱动 WebGL 40x HDR 轮廓辉光"""
    alpha = subject_rgba.split()[3]
    gray = subject_rgba.convert("L")

    # 结合主体内部边缘与外轮廓
    inner_edges = gray.filter(ImageFilter.FIND_EDGES)
    outer_edges = alpha.filter(ImageFilter.FIND_EDGES)
    combined = ImageChops.lighter(inner_edges, outer_edges)

    # 阈值提纯并限定在主体 Alpha 内部
    boosted = combined.point(lambda p: min(255, int(max(0, p - 26) * 2.1)))
    masked_alpha = ImageChops.multiply(boosted, alpha)
    masked_alpha = masked_alpha.filter(ImageFilter.GaussianBlur(radius=0.8))

    out = Image.new("RGBA", subject_rgba.size, (255, 255, 255, 0))
    out.putalpha(masked_alpha)
    return out


def cmd_prompts(args):
    csv_path = Path(args.csv)
    rows = read_csv_rows(csv_path)
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    prompts_json = []
    lines = []
    for row in rows:
        code = row.get("cardCode", "LP-XXXX")
        title = row.get("title", "")
        subject = row.get("subjectDesc", "")
        bg = row.get("backgroundDesc", "")
        light = row.get("lightingPalette", "")

        prompt = (
            f"{subject}, heroic dynamic figurine pose occupying upper-center 50% of vertical frame, "
            f"Nintendo Amiibo & Link's Awakening remake tactile figurine style, designer vinyl art toy, "
            f"soft matte resin & fine short-pile fur texture, stitched fabric details, studio macro miniature photography. "
            f"Background: {bg}, f/1.8 shallow depth-of-field creamy cinematic bokeh background, no sharp clutter behind subject, "
            f"strong crisp warm/cool rim lighting outlining character silhouette against dark atmospheric halo, "
            f"subtle dark vignette in lower 28% safe area for card typography, no text, no watermark, no border. "
            f"Palette: {light}, 3:4 vertical portrait --ar 3:4"
        )
        prompts_json.append({"cardCode": code, "title": title, "prompt": prompt})
        lines.append(f"=== {code} | {title} ===\n{prompt}\n")

    out_path.write_text("\n".join(lines), encoding="utf-8")
    json_path = out_path.with_suffix(".json")
    json_path.write_text(json.dumps(prompts_json, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[OK] 已生成 {len(prompts_json)} 条标准化 3:4 AI 绘图提示词:")
    print(f"  - TXT:  {out_path}")
    print(f"  - JSON: {json_path}")


def cmd_split(args):
    in_dir = Path(args.input)
    out_dir = Path(args.out)
    flat_dir = out_dir / "_flat_for_ui"
    out_dir.mkdir(parents=True, exist_ok=True)
    flat_dir.mkdir(parents=True, exist_ok=True)

    exts = {".png", ".jpg", ".jpeg", ".webp"}
    images = [p for p in sorted(in_dir.iterdir()) if p.is_file() and p.suffix.lower() in exts]
    if not images:
        print(f"[WARN] 目录 {in_dir} 中未找到 png/jpg/webp 原图。")
        return

    print(
        f"[INFO] 检测到 {len(images)} 张原图 | 抠图引擎: {'rembg (AI)' if HAS_REMBG else 'Pillow 兜底'} | "
        f"背景修补: {'OpenCV Telea' if HAS_CV2 else 'Pillow 多尺度扩散'}"
    )
    if not HAS_REMBG:
        print(
            "[TIP] 当前环境未安装 rembg/opencv；如需复杂场景发丝级自动抠图，可执行:\n"
            "      pip install rembg onnxruntime opencv-python-headless\n"
            "      或直接使用 sz-split-image 技能精拆后用本工具 import 模式导入。"
        )

    for idx, img_path in enumerate(images, 1):
        match = CARD_CODE_RE.search(img_path.stem)
        code = match.group(1).upper() if match else img_path.stem.upper()

        raw = Image.open(img_path)
        norm = normalize_to_3x4(raw, TARGET_SIZE)
        subject_rgba, alpha_mask, engine = extract_subject_rgba(norm)
        clean_bg = reconstruct_clean_background(norm, alpha_mask)
        structure_rgba = generate_structure_glow_layer(subject_rgba)

        card_dir = out_dir / code
        card_dir.mkdir(parents=True, exist_ok=True)

        bg_file = card_dir / "background.png"
        sub_file = card_dir / "subject.png"
        str_file = card_dir / "structure.png"

        clean_bg.save(bg_file, format="PNG", optimize=True)
        subject_rgba.save(sub_file, format="PNG", optimize=True)
        structure_rgba.save(str_file, format="PNG", optimize=True)

        # 同时写入扁平目录，方便直接多选拖拽进 managment 网页端
        clean_bg.save(flat_dir / f"{code}_background.png", format="PNG", optimize=True)
        subject_rgba.save(flat_dir / f"{code}_subject.png", format="PNG", optimize=True)
        structure_rgba.save(flat_dir / f"{code}_structure.png", format="PNG", optimize=True)

        print(f"  [{idx}/{len(images)}] {code} 拆层完成 ({engine}) -> {card_dir}")

    print(f"[OK] 全部拆层完成！网页端直接上传可多选: {flat_dir}")


def file_to_data_url(path: Path) -> str:
    ext = path.suffix.lower()
    mime = "image/jpeg" if ext in (".jpg", ".jpeg") else "image/webp" if ext == ".webp" else "image/png"
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def find_layer_files(layers_dir: Path, card_code: str):
    """兼容子目录 (LP-0101/background.png) 与扁平命名 (LP-0101_background.png)"""
    code_up = card_code.upper()
    result = {"bg": None, "subject": None, "structure": None, "preview": None}
    if not layers_dir or not layers_dir.exists():
        return result

    sub_dir = layers_dir / code_up
    if sub_dir.is_dir():
        for name in ("background.png", "background.jpg", "bg.png", "bg.jpg"):
            if (sub_dir / name).is_file():
                result["bg"] = sub_dir / name
                break
        for name in ("subject.png", "character.png"):
            if (sub_dir / name).is_file():
                result["subject"] = sub_dir / name
                break
        for name in ("structure.png", "contour.png"):
            if (sub_dir / name).is_file():
                result["structure"] = sub_dir / name
                break
        for name in ("preview.png", "preview.jpg", "composite.png"):
            if (sub_dir / name).is_file():
                result["preview"] = sub_dir / name
                break

    # 扁平命名补全
    for p in layers_dir.glob("*"):
        if not p.is_file():
            continue
        upper_name = p.name.upper()
        if code_up not in upper_name:
            continue
        lower_name = p.name.lower()
        if not result["bg"] and ("background" in lower_name or "_bg" in lower_name):
            result["bg"] = p
        elif not result["subject"] and ("subject" in lower_name or "character" in lower_name):
            result["subject"] = p
        elif not result["structure"] and ("structure" in lower_name or "contour" in lower_name):
            result["structure"] = p
        elif not result["preview"] and ("preview" in lower_name or "composite" in lower_name):
            result["preview"] = p

    return result


def cmd_import(args):
    csv_path = Path(args.csv)
    layers_dir = Path(args.layers) if args.layers else None
    rows = read_csv_rows(csv_path)

    payload_cards = []
    for row in rows:
        code = row.get("cardCode", "").strip().upper()
        if not code:
            continue
        item = dict(row)
        found = find_layer_files(layers_dir, code) if layers_dir else {"bg": None, "subject": None, "structure": None, "preview": None}
        if found["bg"]:
            item["backgroundDataUrl"] = file_to_data_url(found["bg"])
        if found["subject"]:
            item["subjectDataUrl"] = file_to_data_url(found["subject"])
            # 若仅有 bg + subject（例如来自 sz-split-image），自动现场补生成 structure.png
            if not found["structure"]:
                sub_img = normalize_to_3x4(Image.open(found["subject"]))
                struct_img = generate_structure_glow_layer(sub_img)
                buf = io.BytesIO()
                struct_img.save(buf, format="PNG", optimize=True)
                item["structureDataUrl"] = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
        if found["structure"]:
            item["structureDataUrl"] = file_to_data_url(found["structure"])
        if found["preview"]:
            item["thumbnailDataUrl"] = file_to_data_url(found["preview"])

        payload_cards.append(item)

    if args.out_json:
        out_json = Path(args.out_json)
        out_json.parent.mkdir(parents=True, exist_ok=True)
        out_json.write_text(json.dumps({"cards": payload_cards}, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[OK] 已打包批量导入 JSON ({len(payload_cards)} 张) -> {out_json}")

    if args.api and not args.no_upload:
        endpoint = args.api.rstrip("/") + "/api/cards/batch-import"
        body = json.dumps({"cards": payload_cards, "mode": args.mode}).encode("utf-8")
        headers = {"Content-Type": "application/json"}
        if args.token:
            headers["x-lifepack-admin-token"] = args.token
        req = urllib.request.Request(endpoint, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                resp_data = json.loads(resp.read().decode("utf-8"))
                summary = resp_data.get("summary", {})
                print(
                    f"[OK] 批量导入成功 -> {endpoint}\n"
                    f"     总计: {summary.get('total', 0)} | 新增: {summary.get('createdCount', 0)} | "
                    f"覆盖: {summary.get('updatedCount', 0)} | 跳过: {summary.get('skippedCount', 0)} | "
                    f"失败: {summary.get('failedCount', 0)}"
                )
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")
            print(f"[ERROR] 服务端返回 HTTP {e.code}: {err_body}", file=sys.stderr)
            sys.exit(1)
        except Exception as e:
            print(f"[ERROR] 无法连接到 managment 服务 ({endpoint}): {e}", file=sys.stderr)
            print("        请先运行 `cd managment && npm run dev`，或加 `--out-json batch.json` 导出后在网页端上传。", file=sys.stderr)
            sys.exit(1)


def main():
    parser = argparse.ArgumentParser(description="LIFE PACK 批量生图提示词、自动拆层与 managment 导入工具")
    sub = parser.add_subparsers(dest="command", required=True)

    p_prompts = sub.add_parser("prompts", help="根据标准 CSV 批量生成 3:4 安全区 AI 绘图提示词")
    p_prompts.add_argument("--csv", required=True, help="标准卡片 CSV 路径")
    p_prompts.add_argument("--out", default="batch_out/prompts.txt", help="输出提示词路径")

    p_split = sub.add_parser("split", help="将 AI 原图批量拆分为 background/subject/structure (1080x1440)")
    p_split.add_argument("--input", required=True, help="存放原图的目录（文件名包含卡号如 LP-0101.png）")
    p_split.add_argument("--out", default="batch_out/layers", help="输出拆层目录")

    p_import = sub.add_parser("import", help="将 CSV + 拆层图片一键导入 managment 制作台")
    p_import.add_argument("--csv", required=True, help="标准卡片 CSV 路径")
    p_import.add_argument("--layers", default="", help="拆层图目录（支持 LP-0101/background.png 或扁平命名）")
    p_import.add_argument("--api", default="http://localhost:3001", help="managment 后端地址")
    p_import.add_argument("--no-upload", action="store_true", help="仅打包导出 JSON，不立即推送到后端 API")
    p_import.add_argument("--mode", choices=["skip", "overwrite"], default="skip", help="遇到相同卡号时跳过或覆盖")
    p_import.add_argument("--token", default="", help="可选管理员 Token (ADMIN_API_TOKEN)")
    p_import.add_argument("--out-json", default="", help="可选：同时导出可直接上传到网页端的批量 JSON 包")

    args = parser.parse_args()
    if args.command == "prompts":
        cmd_prompts(args)
    elif args.command == "split":
        cmd_split(args)
    elif args.command == "import":
        cmd_import(args)


if __name__ == "__main__":
    main()
