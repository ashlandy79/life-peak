# LIFE PACK 批量拆层与导卡工具使用说明

本工具与 `docs/card_collection_template.csv` 配套，打通 **「收集文案 → 批量出图 → 自动拆层 → 一键进 `managment` 制作台」** 全链路。

## 1. 从标准表格导出 AI 绘图提示词
```bash
python managment/scripts/batch_split_and_import.py prompts \
  --csv docs/card_collection_template.csv \
  --out batch_out/prompts.txt
```
把 `prompts.txt` 里的提示词贴进 Midjourney / Nano Banana / Flux / 即梦，按卡号保存原图到 `batch_out/raw/`（如 `LP-0101.png`、`LP-0102.png`）。

## 2. 批量自动拆层（统一 1080×1440）
```bash
python managment/scripts/batch_split_and_import.py split \
  --input batch_out/raw \
  --out batch_out/layers
```
- 自动输出每张卡的 `background.png`（已修补主体空洞）、`subject.png`（100% 原像素透明主体）、`structure.png`（HDR 轮廓发光线）。
- **高精度抠图建议**：本地若安装 `pip install rembg onnxruntime opencv-python-headless`，脚本会自动升级为神经网络级抠图 + OpenCV Telea 修补；或者用 `sz-split-image` 技能精拆后直接放进 `batch_out/layers/LP-0101/`。

## 3. 一键批量导入 `managment`
**方式 A（命令行一键推送，需先启动 `managment` 后端）：**
```bash
python managment/scripts/batch_split_and_import.py import \
  --csv docs/card_collection_template.csv \
  --layers batch_out/layers \
  --api http://localhost:3001 \
  --mode overwrite
```

**方式 B（管理后台网页端可视化导入）：**
打开 `managment` → **卡片资产库** → 点击右上角 **「批量导入 (CSV/JSON)」** → 上传 `card_collection_template.csv` 并多选 `batch_out/layers/_flat_for_ui/` 中的 PNG 图即可预览并一键建卡。
