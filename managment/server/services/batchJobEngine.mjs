import * as fs from 'node:fs';
import * as path from 'node:path';
import crypto from 'node:crypto';
import pLimit from 'p-limit';
import { fileURLToPath } from 'node:url';
import { inspectIpRefs } from './ipRefs.mjs';
import { parseCardsCsv } from './csvBatchParser.mjs';
import {
  buildCardFullPrompt,
  detectImageFormat,
  expandMissingPrompts,
  generateCardImage,
  inpaintBackgroundWithGemini,
} from './geminiImageService.mjs';
import { extractTransparentSubject } from './backgroundRemovalService.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const MANAGMENT_ROOT = path.resolve(__dirname, '../..');
export const DEFAULT_DATA_DIR = path.resolve(MANAGMENT_ROOT, 'data');
export const DEFAULT_IP_REFS_DIR = path.resolve(DEFAULT_DATA_DIR, 'ip-refs');
export const DEFAULT_IMPORTS_DIR = path.resolve(DEFAULT_DATA_DIR, 'imports');
export const DEFAULT_BATCH_JOBS_DIR = path.resolve(DEFAULT_DATA_DIR, 'batch-jobs');
export const DEFAULT_UPLOADS_DIR = path.resolve(DEFAULT_DATA_DIR, 'uploads');

for (const dir of [
  DEFAULT_DATA_DIR,
  DEFAULT_IP_REFS_DIR,
  DEFAULT_IMPORTS_DIR,
  DEFAULT_BATCH_JOBS_DIR,
  DEFAULT_UPLOADS_DIR,
]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const activeRuns = new Map();

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  ensureDir(dir);
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.copyFileSync(tmp, filePath);
    try {
      fs.unlinkSync(tmp);
    } catch {}
  }
}

function readJsonSafe(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function getJobDir(jobId, jobsDir = DEFAULT_BATCH_JOBS_DIR) {
  const safeId = String(jobId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) throw new Error('无效的 jobId');
  return path.resolve(jobsDir, safeId);
}

export function toBatchPublicUrl(jobId, subPath) {
  const cleanSub = String(subPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  return `/batch-files/${jobId}/${cleanSub}`;
}

function createInitialCheckpoint(jobId, rows, sourceName = '') {
  const items = {};
  for (const row of rows) {
    items[row.cardCode] = {
      cardCode: row.cardCode,
      rowId: row.rowId,
      status: 'pending', // pending | running | completed | failed
      candidates: [], // [{ fileName, filePath, url, imageSize, createdAt }]
      selectedCandidateUrl: null,
      selectedCandidatePath: null,
      layers: {
        backgroundUrl: null,
        backgroundPath: null,
        subjectUrl: null,
        subjectPath: null,
        subjectEngine: null,
      },
      committedCardId: null,
      error: null,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    jobId,
    sourceName,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    running: false,
    items,
  };
}

export function listBatchJobs(jobsDir = DEFAULT_BATCH_JOBS_DIR) {
  ensureDir(jobsDir);
  const entries = fs.readdirSync(jobsDir, { withFileTypes: true }).filter((e) => e.isDirectory());
  const jobs = [];
  for (const entry of entries) {
    const manifestPath = path.join(jobsDir, entry.name, 'batch_manifest.json');
    const cpPath = path.join(jobsDir, entry.name, 'checkpoint.json');
    if (!fs.existsSync(manifestPath)) continue;
    try {
      const manifest = readJsonSafe(manifestPath, {});
      const cp = readJsonSafe(cpPath, { items: {} });
      const itemList = Object.values(cp.items || {});
      jobs.push({
        jobId: entry.name,
        sourceName: manifest.sourceName || cp.sourceName || entry.name,
        createdAt: manifest.createdAt,
        updatedAt: cp.updatedAt || manifest.updatedAt,
        total: (manifest.rows || []).length,
        completed: itemList.filter((i) => i.status === 'completed').length,
        failed: itemList.filter((i) => i.status === 'failed').length,
        running: activeRuns.has(entry.name),
      });
    } catch {
      // ignore corrupted folder
    }
  }
  return jobs.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

export function createBatchJobFromCsv({
  csvContent,
  sourceName = 'upload.csv',
  jobId: explicitJobId,
  ipRefsDir = DEFAULT_IP_REFS_DIR,
  jobsDir = DEFAULT_BATCH_JOBS_DIR,
}) {
  const ipRefStatus = inspectIpRefs(ipRefsDir);
  const parsed = parseCardsCsv(csvContent, ipRefStatus);

  const jobId =
    explicitJobId ||
    `job-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${crypto.randomBytes(2).toString('hex')}`;
  const jobDir = getJobDir(jobId, jobsDir);
  ensureDir(jobDir);
  ensureDir(path.join(jobDir, 'candidates'));
  ensureDir(path.join(jobDir, 'layers'));

  if (Buffer.isBuffer(csvContent) || typeof csvContent === 'string') {
    fs.writeFileSync(path.join(jobDir, 'source.csv'), csvContent);
  }

  const manifest = {
    jobId,
    sourceName,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    columnMapping: parsed.columnMapping,
    missingRefs: parsed.missingRefs,
    rows: parsed.rows,
  };

  const checkpoint = createInitialCheckpoint(jobId, parsed.rows, sourceName);

  writeJsonAtomic(path.join(jobDir, 'batch_manifest.json'), manifest);
  writeJsonAtomic(path.join(jobDir, 'checkpoint.json'), checkpoint);

  return {
    jobId,
    sourceName,
    rows: parsed.rows,
    columnMapping: parsed.columnMapping,
    missingRefs: parsed.missingRefs,
    ipRefStatus,
    checkpoint,
  };
}

export function loadBatchJob(jobId, { ipRefsDir = DEFAULT_IP_REFS_DIR, jobsDir = DEFAULT_BATCH_JOBS_DIR } = {}) {
  const jobDir = getJobDir(jobId, jobsDir);
  const manifestPath = path.join(jobDir, 'batch_manifest.json');
  const cpPath = path.join(jobDir, 'checkpoint.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`BATCH_JOB_NOT_FOUND: 批处理任务 ${jobId} 不存在`);
  }
  const manifest = readJsonSafe(manifestPath);
  const cp = readJsonSafe(cpPath) || createInitialCheckpoint(jobId, manifest.rows || [], manifest.sourceName);
  const ipRefStatus = inspectIpRefs(ipRefsDir);

  const items = (manifest.rows || []).map((row) => {
    const state = cp.items?.[row.cardCode] || {
      cardCode: row.cardCode,
      rowId: row.rowId,
      status: 'pending',
      candidates: [],
      layers: {},
    };
    return {
      ...row,
      ...(state || {}),
    };
  });

  const completed = items.filter((i) => i.status === 'completed').length;
  const failed = items.filter((i) => i.status === 'failed').length;
  const runningCount = items.filter((i) => i.status === 'running').length;
  const total = items.length;

  return {
    jobId,
    sourceName: manifest.sourceName,
    createdAt: manifest.createdAt,
    updatedAt: cp.updatedAt || manifest.updatedAt,
    running: activeRuns.has(jobId) || Boolean(cp.running && runningCount > 0),
    progress: total > 0 ? Math.round(((completed + failed) / total) * 100) : 0,
    total,
    completed,
    failed,
    pending: Math.max(0, total - completed - failed - runningCount),
    missingRefs: manifest.missingRefs || [],
    ipRefStatus,
    rows: manifest.rows || [],
    items,
  };
}

export function updateBatchJobRows(jobId, updatedRows, { jobsDir = DEFAULT_BATCH_JOBS_DIR, ipRefsDir = DEFAULT_IP_REFS_DIR } = {}) {
  const jobDir = getJobDir(jobId, jobsDir);
  const manifestPath = path.join(jobDir, 'batch_manifest.json');
  const manifest = readJsonSafe(manifestPath);
  if (!manifest) throw new Error(`批处理任务 ${jobId} 不存在`);

  const byCode = new Map((updatedRows || []).map((r) => [String(r.cardCode || '').toUpperCase(), r]));
  manifest.rows = (manifest.rows || []).map((row) => {
    const patch = byCode.get(row.cardCode.toUpperCase());
    if (!patch) return row;
    return {
      ...row,
      title: patch.title !== undefined ? String(patch.title) : row.title,
      subtitle: patch.subtitle !== undefined ? String(patch.subtitle) : row.subtitle,
      taskTitle: patch.taskTitle !== undefined ? String(patch.taskTitle) : patch.taskTitle,
      taskDescription: patch.taskDescription !== undefined ? String(patch.taskDescription) : row.taskDescription,
      quote: patch.quote !== undefined ? String(patch.quote) : row.quote,
      tier: patch.tier !== undefined ? patch.tier : row.tier,
      tags: Array.isArray(patch.tags) ? patch.tags : row.tags,
      imagePrompt: patch.imagePrompt !== undefined ? String(patch.imagePrompt) : row.imagePrompt,
      ipIds: Array.isArray(patch.ipIds) && patch.ipIds.length > 0 ? patch.ipIds : row.ipIds,
    };
  });
  manifest.updatedAt = new Date().toISOString();
  writeJsonAtomic(manifestPath, manifest);
  return loadBatchJob(jobId, { ipRefsDir, jobsDir });
}

export async function expandPromptsForJob(
  jobId,
  { rowIds, model, jobsDir = DEFAULT_BATCH_JOBS_DIR, ipRefsDir = DEFAULT_IP_REFS_DIR } = {}
) {
  const jobDir = getJobDir(jobId, jobsDir);
  const manifestPath = path.join(jobDir, 'batch_manifest.json');
  const manifest = readJsonSafe(manifestPath);
  if (!manifest) throw new Error(`批处理任务 ${jobId} 不存在`);

  const targetSet = Array.isArray(rowIds) && rowIds.length > 0 ? new Set(rowIds) : null;
  const rowsToCheck = (manifest.rows || []).filter(
    (r) => !targetSet || targetSet.has(r.rowId) || targetSet.has(r.cardCode)
  );
  const { updatedRows: expandedSubset, expandedCount } = await expandMissingPrompts(rowsToCheck, { model });

  const subsetMap = new Map(expandedSubset.map((r) => [r.cardCode, r]));
  manifest.rows = (manifest.rows || []).map((r) => subsetMap.get(r.cardCode) || r);
  manifest.updatedAt = new Date().toISOString();
  writeJsonAtomic(manifestPath, manifest);

  const state = loadBatchJob(jobId, { jobsDir, ipRefsDir });
  return { ...state, expandedCount };
}

/**
 * 同步或异步执行批量生图（带 p-limit 并发限制与逐卡 checkpoint.json 断点续传）
 */
export async function runBatchGeneration(
  jobId,
  {
    rowIds = null,
    forceRegenerate = false,
    candidatesPerCard = Number(process.env.CANDIDATES_PER_CARD) || 2,
    imageSize = process.env.DEFAULT_IMAGE_SIZE || '2K',
    concurrency = Number(process.env.BATCH_CONCURRENCY) || 2,
    autoExpandMissing = true,
    jobsDir = DEFAULT_BATCH_JOBS_DIR,
    ipRefsDir = DEFAULT_IP_REFS_DIR,
    onProgress,
  } = {}
) {
  if (activeRuns.has(jobId)) {
    return activeRuns.get(jobId);
  }

  const runner = (async () => {
    const jobDir = getJobDir(jobId, jobsDir);
    const manifestPath = path.join(jobDir, 'batch_manifest.json');
    const cpPath = path.join(jobDir, 'checkpoint.json');
    let manifest = readJsonSafe(manifestPath);
    if (!manifest) throw new Error(`批处理任务 ${jobId} 不存在`);
    let cp = readJsonSafe(cpPath) || createInitialCheckpoint(jobId, manifest.rows || [], manifest.sourceName);

    const ipRefStatus = inspectIpRefs(ipRefsDir);

    if (autoExpandMissing && (manifest.rows || []).some((r) => !String(r.imagePrompt || '').trim())) {
      const expanded = await expandMissingPrompts(manifest.rows);
      manifest.rows = expanded.updatedRows;
      manifest.updatedAt = new Date().toISOString();
      writeJsonAtomic(manifestPath, manifest);
    }

    const filterSet = Array.isArray(rowIds) && rowIds.length > 0 ? new Set(rowIds.map((x) => String(x).toUpperCase())) : null;
    const rowsToRun = (manifest.rows || []).filter((row) => {
      if (filterSet && !filterSet.has(row.cardCode.toUpperCase()) && !filterSet.has(row.rowId.toUpperCase())) {
        return false;
      }
      const existing = cp.items?.[row.cardCode];
      if (!forceRegenerate && existing?.status === 'completed' && (existing.candidates || []).length >= candidatesPerCard) {
        return false; // 断点续传：跳过已完成卡
      }
      return true;
    });

    cp.running = true;
    cp.updatedAt = new Date().toISOString();
    writeJsonAtomic(cpPath, cp);

    const limit = pLimit(Math.max(1, Math.min(4, Number(concurrency) || 2)));

    const updateCardCheckpoint = (cardCode, patch) => {
      cp = readJsonSafe(cpPath) || cp;
      cp.items[cardCode] = {
        ...(cp.items[cardCode] || { cardCode }),
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      cp.updatedAt = new Date().toISOString();
      writeJsonAtomic(cpPath, cp);
      onProgress?.(cp.items[cardCode], cp);
    };

    try {
      await Promise.all(
        rowsToRun.map((row) =>
          limit(async () => {
            const refPaths = [];
            const missingForCard = [];
            for (const id of row.ipIds || []) {
              const info = ipRefStatus.byId[id];
              if (info?.ready && info.filePath) {
                refPaths.push(info.filePath);
              } else {
                missingForCard.push(info?.expectedFileName || `${id}_ref.png`);
              }
            }

            if (missingForCard.length > 0) {
              updateCardCheckpoint(row.cardCode, {
                status: 'failed',
                error: `缺少固定 IP 参考图: ${missingForCard.join(', ')}（请放入 managment/data/ip-refs/）`,
              });
              return;
            }

            updateCardCheckpoint(row.cardCode, { status: 'running', error: null });

            try {
              const fullPrompt = buildCardFullPrompt(row);
              const existingCandidates = forceRegenerate
                ? []
                : [...(cp.items?.[row.cardCode]?.candidates || [])];
              const candidates = [...existingCandidates];

              for (let v = existingCandidates.length + 1; v <= candidatesPerCard; v++) {
                const imgBuf = await generateCardImage({
                  prompt: fullPrompt,
                  refImagePaths: refPaths,
                  imageSize,
                });
                const { ext } = detectImageFormat(imgBuf, '.jpg');
                const fileName = `${row.cardCode}_v${v}${ext}`;
                const relSub = `candidates/${fileName}`;
                const absPath = path.join(jobDir, relSub);
                fs.writeFileSync(absPath, imgBuf);

                candidates.push({
                  version: v,
                  fileName,
                  filePath: absPath,
                  url: toBatchPublicUrl(jobId, relSub),
                  imageSize,
                  createdAt: new Date().toISOString(),
                });
              }

              const prevSelected = cp.items?.[row.cardCode]?.selectedCandidateUrl;
              const selectedObj =
                candidates.find((c) => c.url === prevSelected) || candidates[0] || null;

              updateCardCheckpoint(row.cardCode, {
                status: 'completed',
                candidates,
                selectedCandidateUrl: selectedObj?.url || null,
                selectedCandidatePath: selectedObj?.filePath || null,
                error: null,
              });
            } catch (err) {
              updateCardCheckpoint(row.cardCode, {
                status: 'failed',
                error: err?.message || String(err),
              });
            }
          })
        )
      );
    } finally {
      cp = readJsonSafe(cpPath) || cp;
      cp.running = false;
      cp.updatedAt = new Date().toISOString();
      writeJsonAtomic(cpPath, cp);
      activeRuns.delete(jobId);
    }

    return loadBatchJob(jobId, { jobsDir, ipRefsDir });
  })();

  activeRuns.set(jobId, runner);
  return runner;
}

export function selectCandidateForCard(jobId, cardCode, candidateUrl, { jobsDir = DEFAULT_BATCH_JOBS_DIR } = {}) {
  const jobDir = getJobDir(jobId, jobsDir);
  const cpPath = path.join(jobDir, 'checkpoint.json');
  const cp = readJsonSafe(cpPath);
  if (!cp) throw new Error(`批处理任务 ${jobId} 不存在`);
  const item = cp.items?.[cardCode];
  if (!item) throw new Error(`卡片 ${cardCode} 不在当前批处理任务中`);
  const cand = (item.candidates || []).find((c) => c.url === candidateUrl || c.fileName === candidateUrl);
  if (!cand) throw new Error(`未找到候选图: ${candidateUrl}`);
  item.selectedCandidateUrl = cand.url;
  item.selectedCandidatePath = cand.filePath;
  item.updatedAt = new Date().toISOString();
  cp.updatedAt = new Date().toISOString();
  writeJsonAtomic(cpPath, cp);
  return item;
}

/**
 * 为已选定的卡片成片生成 2.5D 双层切片 (background.png + subject.png)
 */
export async function splitLayersForBatchCard({
  jobId,
  cardCode,
  selectedCandidateUrl,
  imageSize = process.env.DEFAULT_IMAGE_SIZE || '2K',
  jobsDir = DEFAULT_BATCH_JOBS_DIR,
}) {
  const jobDir = getJobDir(jobId, jobsDir);
  const cpPath = path.join(jobDir, 'checkpoint.json');
  const cp = readJsonSafe(cpPath);
  if (!cp) throw new Error(`批处理任务 ${jobId} 不存在`);

  const item = cp.items?.[cardCode];
  if (!item) throw new Error(`卡片 ${cardCode} 不在批处理任务中`);

  const cand =
    (selectedCandidateUrl
      ? (item.candidates || []).find(
          (c) => c.url === selectedCandidateUrl || c.fileName === selectedCandidateUrl
        )
      : null) ||
    (item.selectedCandidateUrl
      ? (item.candidates || []).find((c) => c.url === item.selectedCandidateUrl)
      : null) ||
    item.candidates?.[0];

  if (!cand || !fs.existsSync(cand.filePath)) {
    throw new Error(`卡片 ${cardCode} 尚未生成可用的候选图片`);
  }

  const subSub = `layers/${cardCode}_subject.png`;
  const subAbs = path.join(jobDir, subSub);

  // 1. 并行执行 Gemini 背景抹除修补 & 本地透明主体抠图
  const [bgBuffer, subRes] = await Promise.all([
    inpaintBackgroundWithGemini({
      previewImagePath: cand.filePath,
      imageSize: cand.imageSize || imageSize,
    }),
    extractTransparentSubject(cand.filePath, subAbs),
  ]);

  const { ext: bgExt } = detectImageFormat(bgBuffer, '.jpg');
  const bgSub = `layers/${cardCode}_bg${bgExt}`;
  const bgAbs = path.join(jobDir, bgSub);
  fs.writeFileSync(bgAbs, bgBuffer);

  item.selectedCandidateUrl = cand.url;
  item.selectedCandidatePath = cand.filePath;
  item.layers = {
    backgroundUrl: toBatchPublicUrl(jobId, bgSub),
    backgroundPath: bgAbs,
    subjectUrl: toBatchPublicUrl(jobId, subSub),
    subjectPath: subAbs,
    subjectEngine: subRes.engine,
  };
  item.updatedAt = new Date().toISOString();
  cp.updatedAt = new Date().toISOString();
  writeJsonAtomic(cpPath, cp);

  return {
    cardCode,
    previewUrl: cand.url,
    backgroundImage: item.layers.backgroundUrl,
    subjectImage: item.layers.subjectUrl,
    engine: subRes.engine,
  };
}

function buildCompatibilityLifeSealMeta(row, indexNum) {
  const tier = row.tier || 'common';
  const badgeMap = {
    'category-food': 'food',
    'category-travel': 'travel',
    'category-social': 'social',
    'category-night': 'night',
    'category-self': 'self',
    'category-emotion': 'emotion',
  };
  const labelMap = {
    'category-food': '食物',
    'category-travel': '出行',
    'category-social': '社交',
    'category-night': '夜间',
    'category-self': '自我',
    'category-emotion': '情绪',
  };
  const badge = badgeMap[row.categoryId] || 'self';
  const badgeCustomText = labelMap[row.categoryId] || '生活';
  const rarityText =
    tier === 'rare'
      ? 'RARE · LIFE EVENT'
      : tier === 'advanced'
      ? 'ADVANCED · LIFE EVENT'
      : 'COMMON · LIFE EVENT';

  return {
    tier,
    enableOverlay: true,
    badgeCategory: badge,
    badgeCustomText,
    cardNumber: row.cardCode.startsWith('#') ? row.cardCode : `#${String(indexNum).padStart(3, '0')}`,
    showSealCrest: true,
    sealTitle: 'LIFE SEAL',
    taskHeader: '今日奇遇',
    taskMainText: row.taskTitle || row.title,
    taskSubText: row.subtitle || row.taskDescription,
    tags: (row.tags || []).slice(0, 3).map((lbl, idx) => ({
      id: `tag-batch-${idx}`,
      icon: 'sparkle',
      label: lbl,
      stars: 4,
    })),
    sectorState: 'sealed',
    sectorCustomText: '待解封',
    rarityText,
  };
}

/**
 * 将已选定的批次卡片正式写入 uploads/ 与 db.json，完全兼容 CardStudioView & DigitalPackStudioView ZIP 导出
 */
export function commitBatchJobToDb({
  jobId,
  selectedItems,
  mode = 'overwrite',
  jobsDir = DEFAULT_BATCH_JOBS_DIR,
  uploadsDir = DEFAULT_UPLOADS_DIR,
  dbOps,
}) {
  const jobDir = getJobDir(jobId, jobsDir);
  const manifestPath = path.join(jobDir, 'batch_manifest.json');
  const cpPath = path.join(jobDir, 'checkpoint.json');
  const manifest = readJsonSafe(manifestPath);
  const cp = readJsonSafe(cpPath);
  if (!manifest || !cp) throw new Error(`批处理任务 ${jobId} 不存在`);

  const rowsByCode = new Map((manifest.rows || []).map((r) => [r.cardCode.toUpperCase(), r]));
  const targets =
    Array.isArray(selectedItems) && selectedItems.length > 0
      ? selectedItems
      : Object.values(cp.items || {})
          .filter((item) => item.status === 'completed' && (item.selectedCandidatePath || item.candidates?.[0]))
          .map((item) => ({
            cardCode: item.cardCode,
            selectedCandidateUrl: item.selectedCandidateUrl,
          }));

  if (targets.length === 0) {
    throw new Error('没有可入库的已完成卡片，请先至少完成并选定一张卡片');
  }

  const snapshotPath = dbOps.createDatabaseSnapshot();
  const db = dbOps.loadDatabase();

  const copyIntoUploads = (srcPath, assetType, logicalName) => {
    if (!srcPath || !fs.existsSync(srcPath)) return null;
    ensureDir(uploadsDir);
    const ext = path.extname(srcPath) || '.png';
    const fileName = `batch-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const dstPath = path.join(uploadsDir, fileName);
    fs.copyFileSync(srcPath, dstPath);

    const meta = dbOps.inspectImageFile(dstPath);
    if (!meta.ok) {
      try {
        fs.unlinkSync(dstPath);
      } catch {}
      throw new Error(`图片校验失败 (${logicalName}): ${meta.reason}`);
    }

    const record = {
      id: `asset-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      name: logicalName,
      assetType,
      mimeType: meta.mimeType,
      width: meta.width,
      height: meta.height,
      hasAlpha: meta.hasAlpha,
      fileSize: meta.fileSize,
      version: 1,
      sourceFileName: path.basename(srcPath),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      validationStatus: 'PASSED',
      validationMessages: [],
      storageKey: fileName,
      url: `/uploads/${fileName}`,
    };
    db.assets.unshift(record);
    return record;
  };

  const importedCardIds = [];
  const skipped = [];

  try {
    for (const sel of targets) {
      const code = String(sel.cardCode || '').toUpperCase();
      const row = rowsByCode.get(code);
      const cpItem = cp.items?.[code];
      if (!row || !cpItem) continue;

      const existingIdx = db.cards.findIndex((c) => c.cardCode.toLowerCase() === code.toLowerCase());
      if (existingIdx !== -1 && mode === 'skip') {
        skipped.push(code);
        continue;
      }

      const chosenCand =
        (sel.selectedCandidateUrl
          ? (cpItem.candidates || []).find((c) => c.url === sel.selectedCandidateUrl)
          : null) ||
        (cpItem.selectedCandidateUrl
          ? (cpItem.candidates || []).find((c) => c.url === cpItem.selectedCandidateUrl)
          : null) ||
        cpItem.candidates?.[0];

      if (!chosenCand || !fs.existsSync(chosenCand.filePath)) continue;

      const previewExt = path.extname(chosenCand.filePath) || '.jpg';
      const previewAsset = copyIntoUploads(chosenCand.filePath, 'PREVIEW', `${code}_preview${previewExt}`);
      const bgSrcPath = cpItem.layers?.backgroundPath && fs.existsSync(cpItem.layers.backgroundPath)
        ? cpItem.layers.backgroundPath
        : chosenCand.filePath;
      const bgExt = path.extname(bgSrcPath) || '.jpg';
      const bgAsset = copyIntoUploads(bgSrcPath, 'BACKGROUND', `${code}_bg${bgExt}`);
      const subjectAsset =
        cpItem.layers?.subjectPath && fs.existsSync(cpItem.layers.subjectPath)
          ? copyIntoUploads(cpItem.layers.subjectPath, 'SUBJECT', `${code}_subject.png`)
          : null;

      const matchedTpl =
        (db.frames || []).find((f) => f.rarityTier === row.tier) || (db.frames || [])[0] || null;
      const rimColor =
        matchedTpl?.rimColor ||
        (row.tier === 'common' ? 'silver' : row.tier === 'advanced' ? 'gold' : 'pearl-blue');
      const existingCard = existingIdx !== -1 ? db.cards[existingIdx] : null;
      const nowIso = new Date().toISOString();
      const numMatch = code.match(/(\d+)$/);
      const numVal = numMatch ? Number.parseInt(numMatch[1], 10) : row.rowIndex || 1;

      const cardDef = {
        schemaVersion: '1.0.0',
        id: existingCard?.id || `card-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        cardCode: code,
        internalName: row.title,
        title: row.title,
        subtitle: row.subtitle || row.seriesName,
        description: row.quote,
        locale: 'zh-CN',
        seriesId: row.seriesId || db.series?.[0]?.id || 'series-life-moments',
        seriesName: row.seriesName,
        primaryCategoryId: row.categoryId || db.categories?.[0]?.id || 'category-self',
        tags: row.tags || [],
        characterIds: row.ipIds || ['sprout'],
        frameTemplateId: matchedTpl?.id || null,
        status: 'READY',
        version: existingCard ? (existingCard.version || 1) + 1 : 1,
        contextMatch: {
          weatherSuitability: row.weather ? row.weather.split(',').map((s) => s.trim()).filter(Boolean) : ['any'],
          timeSlots: row.timeSlots ? row.timeSlots.split(',').map((s) => s.trim()).filter(Boolean) : ['any'],
          moodTags: row.moodTags ? row.moodTags.split(',').map((s) => s.trim()).filter(Boolean) : ['any'],
          mbtiAffinity: row.mbtiAffinity ? row.mbtiAffinity.split(',').map((s) => s.trim()).filter(Boolean) : [],
          imagePrompt: row.imagePrompt,
          hotTopicSource: row.quote,
        },
        task: {
          title: row.taskTitle || row.title,
          description: row.taskDescription || row.title,
          steps: [row.taskDescription || row.title],
          completionCriteria: '完成体验或在平替方案中选择放松即可解封。',
          estimatedMinutes: row.estimatedMinutes || 15,
          difficulty: row.tier === 'common' ? 'LIGHT' : row.tier === 'advanced' ? 'NORMAL' : 'BOLD',
          locationType: 'ANY',
          budgetLevel: 'FREE',
          socialIntensity: 'NONE',
          completionTitle: `${row.title} · 解封完成！`,
          completionMessage: row.quote,
          blessingTexts: [row.quote],
          recordPrompt: row.recordPrompt || '这一刻你的脑袋里飘过了什么念头？',
          recordOptions: ['TEXT', 'IMAGE'],
          recordRequired: false,
          allowCollectWithoutRecord: true,
          defaultRecordVisibility: 'PRIVATE',
          requiresPurchase: false,
          requiresStrangerInteraction: false,
        },
        visual: {
          canvasWidth: previewAsset?.width || 1080,
          canvasHeight: previewAsset?.height || 1440,
          aspectRatio: '3:4',
          sourceImageAssetId: previewAsset?.id || null,
          backgroundAssetId: bgAsset?.id || previewAsset?.id || null,
          subjectAssetId: subjectAsset?.id || null,
          foregroundOccluderAssetId: null,
          foregroundAccentAssetId: null,
          frameAssetSnapshotId: matchedTpl?.id || null,
          stylePresetId: 'style-holo-collectible',
          compositePreviewAssetId: previewAsset?.id || null,
          thumbnailAssetId: previewAsset?.url || null,
          cardBackTemplateId: null,
          // 兼容规格 4.3 与移动端扩展字段
          previewImage: previewAsset?.url,
          backgroundImage: bgAsset?.url || previewAsset?.url,
          subjectImage: subjectAsset?.url || undefined,
          renderConfig: {
            tcgParameters: {
              ...(matchedTpl?.renderParameters || dbOps.defaultTcgParameters || {}),
              depth: subjectAsset ? 1.45 : 0.85,
              rimColor,
              structureLightMode:
                matchedTpl?.structureLightMode ||
                (row.tier === 'common' ? 'subtle-sun' : row.tier === 'advanced' ? 'tyndall-gold' : 'holo-rainbow'),
              opticalMask: matchedTpl?.opticalMask || 'holo-rainbow',
              isSealed: true,
            },
            lifeSealMeta: buildCompatibilityLifeSealMeta(row, numVal),
            rimColor,
            backgroundUrl: bgAsset?.url || previewAsset?.url,
            ...(subjectAsset?.url ? { subjectUrl: subjectAsset.url } : {}),
            thumbnailUrl: previewAsset?.url,
          },
        },
        // 顶层别名兼容（便于外部脚本与卡片列表直接读取）
        quote: row.quote,
        tier: row.tier,
        previewImage: previewAsset?.url,
        backgroundImage: bgAsset?.url || previewAsset?.url,
        ...(subjectAsset?.url ? { subjectImage: subjectAsset.url } : {}),
        createdAt: existingCard?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      if (existingIdx !== -1) {
        db.cards[existingIdx] = cardDef;
      } else {
        db.cards.unshift(cardDef);
      }

      cpItem.committedCardId = cardDef.id;
      cpItem.updatedAt = nowIso;
      importedCardIds.push(cardDef.id);
    }

    dbOps.saveDatabase(db);
    writeJsonAtomic(cpPath, cp);

    return {
      importedCount: importedCardIds.length,
      skippedCount: skipped.length,
      cardIds: importedCardIds,
      skipped,
    };
  } catch (err) {
    dbOps.rollbackFromSnapshot(snapshotPath);
    throw err;
  }
}
