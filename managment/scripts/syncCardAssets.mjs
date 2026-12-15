#!/usr/bin/env node
/**
 * LIFE PACK 本地固定目录素材一键同步脚本
 * 用法：
 *   node managment/scripts/syncCardAssets.mjs
 *   node managment/scripts/syncCardAssets.mjs LP-0105 LP-0420
 *
 * 自动扫描 managment/public/cards/<cardCode>/ 及 managment/public/models/characters/<characterId>.glb，
 * 将发现的图层 PNG 与 3D GLB 模型绑定到 managment/data/db.json 中对应卡片，并打印完备清单报告。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dbFile = path.resolve(rootDir, 'data/db.json');
const publicCardsDir = path.resolve(rootDir, 'public/cards');
const charModelsDir = path.resolve(rootDir, 'public/models/characters');

const filterCodes = process.argv.slice(2).map((c) => c.toLowerCase());
const filterSet = filterCodes.length > 0 ? new Set(filterCodes) : null;

function findMatchingFile(dir, candidates) {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir);
  const map = new Map(files.map((f) => [f.toLowerCase(), f]));
  for (const cand of candidates) {
    const found = map.get(cand.toLowerCase());
    if (found) return found;
  }
  return null;
}

if (!fs.existsSync(dbFile)) {
  console.error('❌ 未找到数据库文件:', dbFile);
  process.exit(1);
}

const db = JSON.parse(fs.readFileSync(dbFile, 'utf-8'));
const existingFolders = fs.existsSync(publicCardsDir)
  ? fs.readdirSync(publicCardsDir, { withFileTypes: true }).filter((d) => d.isDirectory())
  : [];
const folderMap = new Map(existingFolders.map((d) => [d.name.toLowerCase(), d.name]));

let updatedCards = 0;
console.log(`\n📦 LIFE PACK 素材同步扫描开始 (目录: ${publicCardsDir})\n`);

for (const card of db.cards || []) {
  if (filterSet && !filterSet.has(card.cardCode.toLowerCase())) continue;

  const codeLower = card.cardCode.toLowerCase();
  const actualFolder = folderMap.get(codeLower) || codeLower;
  const cardDir = path.resolve(publicCardsDir, actualFolder);
  const v = card.visual || (card.visual = {});

  const bound = [];
  let dirty = false;

  const bind = (key, url, label) => {
    if (v[key] !== url) {
      v[key] = url;
      dirty = true;
      bound.push(label);
    }
  };

  const bg = findMatchingFile(cardDir, ['background.png', 'background.jpg', 'background.webp', 'bg.png']);
  const mid = findMatchingFile(cardDir, ['midground.png', 'mid.png', 'accent.png']);
  const subj = findMatchingFile(cardDir, ['subject.png', 'character.png', 'fg.png']);
  const struct = findMatchingFile(cardDir, ['structure.png', 'occluder.png']);
  const preview = findMatchingFile(cardDir, ['composite_preview.png', 'preview.png', 'thumb.png']);
  const source = findMatchingFile(cardDir, ['source.png', 'source.jpg', 'raw.png', `${codeLower}.png`]);
  const model = findMatchingFile(cardDir, ['model.glb', 'figure.glb', `${codeLower}.glb`, 'model.gltf']);
  const diorama = findMatchingFile(cardDir, ['diorama.glb', 'base.glb', 'desk.glb', '台面.glb']);

  if (bg) bind('backgroundAssetId', `/cards/${actualFolder}/${bg}`, `背景:${bg}`);
  if (mid) {
    bind('midgroundAssetId', `/cards/${actualFolder}/${mid}`, `中景:${mid}`);
    if (!v.foregroundAccentAssetId) {
      v.foregroundAccentAssetId = `/cards/${actualFolder}/${mid}`;
      dirty = true;
    }
  }
  if (subj) bind('subjectAssetId', `/cards/${actualFolder}/${subj}`, `主体:${subj}`);
  if (struct) bind('foregroundOccluderAssetId', `/cards/${actualFolder}/${struct}`, `结构线:${struct}`);
  if (preview) {
    bind('compositePreviewAssetId', `/cards/${actualFolder}/${preview}`, `预览:${preview}`);
    if (v.thumbnailAssetId !== `/cards/${actualFolder}/${preview}`) {
      v.thumbnailAssetId = `/cards/${actualFolder}/${preview}`;
      dirty = true;
    }
  } else if (bg && !v.thumbnailAssetId) {
    v.thumbnailAssetId = `/cards/${actualFolder}/${bg}`;
    dirty = true;
  }
  if (source) bind('sourceImageAssetId', `/cards/${actualFolder}/${source}`, `原图:${source}`);

  if (model) {
    bind('model3dUrl', `/cards/${actualFolder}/${model}`, `3D模型:${model}`);
  } else if (!v.model3dUrl) {
    const charId = card.productionSpec?.characterId || card.characterIds?.[0];
    if (charId) {
      const shared = findMatchingFile(charModelsDir, [`${charId}.glb`, `${charId}.gltf`]);
      if (shared) {
        bind('model3dUrl', `/models/characters/${shared}`, `公共角色3D:${shared}`);
      }
    }
  }

  if (diorama) {
    bind('dioramaBaseUrl', `/cards/${actualFolder}/${diorama}`, `专属台面:${diorama}`);
  }

  const tpl = (db.frames || []).find((f) => f.id === card.frameTemplateId);
  const needs3d =
    typeof card.requires3dOverride === 'boolean'
      ? card.requires3dOverride
      : typeof tpl?.requires3dModel === 'boolean'
      ? tpl.requires3dModel
      : (tpl?.rarityTier || card.visual?.renderConfig?.lifeSealMeta?.tier) === 'rare';

  const missing = [];
  if (!v.backgroundAssetId) missing.push(`public/cards/${codeLower}/background.png`);
  if (!v.subjectAssetId) missing.push(`public/cards/${codeLower}/subject.png`);
  if (needs3d && !v.model3dUrl) missing.push(`public/cards/${codeLower}/model.glb`);

  if (dirty) {
    if (missing.length === 0 && card.status === 'DRAFT') {
      card.status = 'READY_FOR_REVIEW';
    }
    card.updatedAt = new Date().toISOString();
    updatedCards++;
  }

  const icon = missing.length === 0 ? '✅' : '⏳';
  console.log(
    `${icon} ${card.cardCode} ${card.title.padEnd(8, '　')} | 新增绑定: ${
      bound.length ? bound.join(', ') : '无'
    } | 待补齐: ${missing.length ? missing.join(', ') : '全部完备'}`
  );
}

if (updatedCards > 0) {
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2), 'utf-8');
  console.log(`\n✨ 同步完成：共更新 ${updatedCards} 张卡片到 data/db.json。\n`);
} else {
  console.log('\nℹ️ 本次扫描没有发现新的未绑定素材文件。\n');
}
