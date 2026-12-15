#!/usr/bin/env node
/**
 * LIFE PACK · 下载素材一键自动归档脚本
 *
 * 将你从 Google Flow / 混元3D 下载到同一个平铺目录里的文件（如 lp-0101__source.png、
 * lp-0101__subject.png、lp-0101__midground.png、lp-0101__background.png、lp-0101__model.glb）
 * 按双下划线规则自动分类归档到 managment/public/cards/<cardCode>/<layer>.<ext>！
 *
 * 用法：
 *   node scripts/organizeDownloadedAssets.mjs "C:\Users\1\Downloads\flow_batch"
 *   node scripts/organizeDownloadedAssets.mjs "C:\Users\1\Downloads\flow_batch" --move
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_CARDS_DIR = path.join(ROOT_DIR, 'public', 'cards');

const ALLOWED_LAYERS = new Set([
  'source',
  'hero',
  'background',
  'midground',
  'subject',
  'structure',
  'composite_preview',
  'model',
  'diorama',
]);

function main() {
  const args = process.argv.slice(2);
  const moveMode = args.includes('--move');
  const srcArg = args.find((a) => !a.startsWith('--'));

  if (!srcArg) {
    console.log('用法: node scripts/organizeDownloadedAssets.mjs <下载文件夹路径> [--move]');
    process.exit(1);
  }

  const srcDir = path.resolve(srcArg);
  if (!fs.existsSync(srcDir)) {
    console.error('❌ 目录不存在:', srcDir);
    process.exit(1);
  }

  const files = fs.readdirSync(srcDir, { withFileTypes: true }).filter((f) => f.isFile());
  let organized = 0;
  let skipped = 0;

  for (const file of files) {
    // 匹配形如 lp-0101__subject.png / LP-0105__background.webp / lp-0105__model.glb
    const match = file.name.match(/^(lp-\d+)__([a-z0-9_]+)\.(png|jpg|jpeg|webp|glb|gltf)$/i);
    if (!match) {
      skipped++;
      continue;
    }
    const cardCodeLower = match[1].toLowerCase();
    let layerName = match[2].toLowerCase();
    const ext = match[3].toLowerCase();

    if (!ALLOWED_LAYERS.has(layerName)) {
      skipped++;
      continue;
    }
    if (layerName === 'hero') layerName = 'source';

    const targetDir = path.join(PUBLIC_CARDS_DIR, cardCodeLower);
    fs.mkdirSync(targetDir, { recursive: true });

    const srcFile = path.join(srcDir, file.name);
    const dstFile = path.join(targetDir, `${layerName}.${ext}`);

    if (moveMode) {
      fs.renameSync(srcFile, dstFile);
    } else {
      fs.copyFileSync(srcFile, dstFile);
    }

    // 如果是整图 source，同时顺手同步一份 composite_preview.png 方便管理台缩略图展示
    if (layerName === 'source' && !fs.existsSync(path.join(targetDir, `composite_preview.${ext}`))) {
      fs.copyFileSync(dstFile, path.join(targetDir, `composite_preview.${ext}`));
    }

    organized++;
    console.log(`  ✓ ${file.name}  ->  public/cards/${cardCodeLower}/${layerName}.${ext}`);
  }

  console.log(`\n🎉 归档完成：成功 ${organized} 个文件，跳过非标准命名 ${skipped} 个文件。`);
  console.log(`👉 接下来运行 "node scripts/syncCardAssets.mjs" 或在管理台点击「扫描本地素材目录」即可一键绑定！`);
}

main();
