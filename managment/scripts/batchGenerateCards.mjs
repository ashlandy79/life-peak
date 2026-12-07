#!/usr/bin/env node
/**
 * LIFE PACK 批量生图引擎 CLI 工具 (Gemini Interactions API + 2.5D 双层拆解 + 一键入库 db.json)
 *
 * 用法示例:
 *   1) 检查环境与 CSV 映射（干跑，不消耗额度）:
 *      node scripts/batchGenerateCards.mjs --csv data/imports/LIFE_PACK_cards_2026-11-30.csv --dry-run
 *
 *   2) 完整执行批量生图（支持断点续传）:
 *      node scripts/batchGenerateCards.mjs --csv data/imports/LIFE_PACK_cards_2026-11-30.csv --generate
 *
 *   3) 断点续传指定任务、生成 2.5D 双层切片并写入 db.json:
 *      node scripts/batchGenerateCards.mjs --job <jobId> --generate --split --commit
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { inspectIpRefs } from '../server/services/ipRefs.mjs';
import {
  DEFAULT_DATA_DIR,
  DEFAULT_IMPORTS_DIR,
  DEFAULT_IP_REFS_DIR,
  DEFAULT_UPLOADS_DIR,
  commitBatchJobToDb,
  createBatchJobFromCsv,
  expandPromptsForJob,
  loadBatchJob,
  runBatchGeneration,
  splitLayersForBatchCard,
} from '../server/services/batchJobEngine.mjs';
import { hasConfiguredGeminiKey } from '../server/services/geminiImageService.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MANAGMENT_ROOT = path.resolve(__dirname, '..');

// 强制从 managment/.env 加载密钥
dotenv.config({ path: path.resolve(MANAGMENT_ROOT, '.env') });

function parseArgs(argv) {
  const args = {
    csv: path.join(DEFAULT_IMPORTS_DIR, 'LIFE_PACK_cards_2026-11-30.csv'),
    job: '',
    dryRun: false,
    expandOnly: false,
    generate: false,
    split: false,
    commit: false,
    force: false,
    size: process.env.DEFAULT_IMAGE_SIZE || '2K',
    candidates: Number(process.env.CANDIDATES_PER_CARD) || 2,
    concurrency: Number(process.env.BATCH_CONCURRENCY) || 2,
    mode: 'overwrite',
    cards: '',
  };

  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = argv[i + 1];
    if (k === '--csv' && next) {
      args.csv = path.resolve(process.cwd(), next);
      i++;
    } else if (k === '--job' && next) {
      args.job = next;
      i++;
    } else if (k === '--size' && next) {
      args.size = next.toUpperCase();
      i++;
    } else if (k === '--candidates' && next) {
      args.candidates = Math.max(1, Number.parseInt(next, 10) || 2);
      i++;
    } else if (k === '--concurrency' && next) {
      args.concurrency = Math.max(1, Number.parseInt(next, 10) || 2);
      i++;
    } else if (k === '--mode' && next) {
      args.mode = next === 'skip' ? 'skip' : 'overwrite';
      i++;
    } else if (k === '--cards' && next) {
      args.cards = next;
      i++;
    } else if (k === '--dry-run') {
      args.dryRun = true;
    } else if (k === '--expand-only') {
      args.expandOnly = true;
    } else if (k === '--generate') {
      args.generate = true;
    } else if (k === '--split') {
      args.split = true;
    } else if (k === '--commit') {
      args.commit = true;
    } else if (k === '--force') {
      args.force = true;
    } else if (k === '--help' || k === '-h') {
      printUsage();
      process.exit(0);
    }
  }
  return args;
}

function printUsage() {
  console.log(`
LIFE PACK 批量生图引擎 CLI (Gemini Interactions API)

用法:
  node scripts/batchGenerateCards.mjs [选项]

选项:
  --csv <path>          CSV 路径 (默认: data/imports/LIFE_PACK_cards_2026-11-30.csv)
  --job <jobId>         恢复已有任务 (读取 data/batch-jobs/<jobId>/checkpoint.json)
  --dry-run             仅检查 IP 参考图就绪情况与 CSV 解析映射，不调用 API
  --expand-only         仅使用文本模型补全缺失英文 imagePrompt 并缓存到 manifest
  --generate            运行批量生图（支持断点续传跳过已完成卡）
  --split               为已完成卡片生成 2.5D 双层切片 (background.png + subject.png)
  --commit              将选定成片与双层切片正式写入 data/uploads/ 与 data/db.json
  --cards <A,B>         仅处理指定卡号（如 LP-0101,LP-0102）
  --size <1K|2K|4K>     出图分辨率（注意 K 大写，默认读取 DEFAULT_IMAGE_SIZE=2K）
  --candidates <n>      每张卡生成候选数（默认 2）
  --concurrency <n>     并发上限（默认 2）
  --mode <skip|overwrite> 入库冲突策略（默认 overwrite）
  --force               强制重跑已完成的卡片（忽略 checkpoint 跳过）
`);
}

// 轻量独立图像头检测与 db.json 原子读写器，无需启动 Vite/tsx
function inspectPngJpgWebp(filePath) {
  const buf = fs.readFileSync(filePath);
  const stat = fs.statSync(filePath);
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const colorType = buf[25] ?? 6;
    return {
      ok: true,
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
      hasAlpha: colorType === 4 || colorType === 6,
      mimeType: 'image/png',
      fileSize: stat.size,
    };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    let width = 0;
    let height = 0;
    let offset = 2;
    while (offset + 4 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        height = buf.readUInt16BE(offset + 5);
        width = buf.readUInt16BE(offset + 7);
        break;
      }
      const len = buf.readUInt16BE(offset + 2);
      offset += 2 + len;
    }
    return {
      ok: true,
      width: width || 1080,
      height: height || 1440,
      hasAlpha: false,
      mimeType: 'image/jpeg',
      fileSize: stat.size,
    };
  }
  return { ok: false, reason: '不支持的图像格式' };
}

function createStandaloneDbOps() {
  const dbPath = path.join(DEFAULT_DATA_DIR, 'db.json');
  const bakPath = path.join(DEFAULT_DATA_DIR, 'db.bak.json');
  const backupsDir = path.join(DEFAULT_DATA_DIR, 'backups');
  if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });

  return {
    inspectImageFile: inspectPngJpgWebp,
    loadDatabase() {
      if (!fs.existsSync(dbPath)) {
        throw new Error(`找不到数据库文件 ${dbPath}，请先运行一次 managment 后端初始化 db.json`);
      }
      return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    },
    saveDatabase(data) {
      const tmp = `${dbPath}.tmp.${process.pid}.${Date.now()}`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
      if (fs.existsSync(dbPath)) fs.copyFileSync(dbPath, bakPath);
      try {
        fs.renameSync(tmp, dbPath);
      } catch {
        fs.copyFileSync(tmp, dbPath);
        try {
          fs.unlinkSync(tmp);
        } catch {}
      }
    },
    createDatabaseSnapshot() {
      const snap = path.join(backupsDir, `snapshot-${Date.now()}-${process.pid}.json`);
      if (fs.existsSync(dbPath)) fs.copyFileSync(dbPath, snap);
      return snap;
    },
    rollbackFromSnapshot(snap) {
      if (snap && fs.existsSync(snap)) {
        fs.copyFileSync(snap, dbPath);
        return true;
      }
      return false;
    },
    defaultTcgParameters: {
      depth: 1.45,
      contourBrightness: 0.28,
      power: 1.05,
      opticalMask: 'holo-rainbow',
      maskIntensity: 1.15,
      frostedBlur: 0.65,
      rimColor: 'pearl-blue',
      rimStrength: 0.9,
      structureLightMode: 'holo-rainbow',
      starIntensity: 1.1,
      bloomIntensity: 1.0,
      glareIntensity: 1.0,
      bgZoom: 1.65,
      isSealed: true,
    },
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const ipStatus = inspectIpRefs(DEFAULT_IP_REFS_DIR);

  console.log('\n=== LIFE PACK 固定 IP 参考图检查 (managment/data/ip-refs/) ===');
  for (const item of ipStatus.items) {
    console.log(
      `  ${item.ready ? '[OK]  ' : '[MISS]'} ${item.ipId.padEnd(7)} | ${item.zhName} (${item.enName}) -> ${
        item.ready ? item.fileName : `缺少 ${item.expectedFileName}`
      }`
    );
  }
  console.log(`  Gemini API Key: ${hasConfiguredGeminiKey() ? '已配置' : '未配置（请在 managment/.env 设置 GEMINI_API_KEY）'}`);

  let jobState;
  if (args.job) {
    jobState = loadBatchJob(args.job);
    console.log(`\n[Resume] 载入已有批处理任务: ${jobState.jobId} (已完成 ${jobState.completed}/${jobState.total})`);
  } else {
    if (!fs.existsSync(args.csv)) {
      console.error(`\n[ERROR] 找不到 CSV 文件: ${args.csv}`);
      console.error('请将 LIFE_PACK_cards_2026-11-30.csv 放入 managment/data/imports/ 或使用 --csv 指定路径。');
      process.exit(1);
    }
    const csvBuf = fs.readFileSync(args.csv);
    const created = createBatchJobFromCsv({
      csvContent: csvBuf,
      sourceName: path.basename(args.csv),
    });
    jobState = loadBatchJob(created.jobId);
    console.log(`\n[Init] 已解析 CSV (${jobState.total} 张卡片) -> Job ID: ${jobState.jobId}`);
    console.log(`       识别字段映射:`, JSON.stringify(created.columnMapping));
    if (created.missingRefs.length > 0) {
      console.warn(`[WARN] 检测到当前任务缺少角色参考图: ${created.missingRefs.join(', ')}`);
    }
  }

  const filterIds = args.cards
    ? args.cards
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    : null;

  if (args.dryRun || (!args.expandOnly && !args.generate && !args.split && !args.commit)) {
    console.log('\n[Dry-Run 预览前 5 张映射结果]:');
    for (const r of jobState.rows.slice(0, 5)) {
      console.log(
        `  - ${r.cardCode} | IP:${r.ipIds.join('+')} | ${r.tier} | ${r.title} | prompt:${r.imagePrompt ? '已就绪' : '待AI补全'}`
      );
    }
    console.log(`\n提示: 使用以下命令继续执行该任务:\n  node scripts/batchGenerateCards.mjs --job ${jobState.jobId} --generate --split --commit`);
    return;
  }

  if (args.expandOnly || args.generate) {
    const missingPromptCount = jobState.rows.filter((r) => !String(r.imagePrompt || '').trim()).length;
    if (missingPromptCount > 0) {
      console.log(`\n[Text Expand] 检测到 ${missingPromptCount} 张卡片缺少英文 imagePrompt，正在调用 ${process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite'} 补全...`);
      const expanded = await expandPromptsForJob(jobState.jobId, { rowIds: filterIds });
      console.log(`[Text Expand] 已补全并缓存到 batch_manifest.json (${expanded.expandedCount} 张)`);
    }
  }

  if (args.generate) {
    console.log(`\n[Generate] 开始批量生图 (size=${args.size}, candidates=${args.candidates}, concurrency=${args.concurrency})...`);
    jobState = await runBatchGeneration(jobState.jobId, {
      rowIds: filterIds,
      forceRegenerate: args.force,
      candidatesPerCard: args.candidates,
      imageSize: args.size,
      concurrency: args.concurrency,
      autoExpandMissing: false,
      onProgress(cardItem) {
        if (cardItem.status === 'completed') {
          console.log(`  [OK]   ${cardItem.cardCode} 已生成 ${cardItem.candidates.length} 张候选图`);
        } else if (cardItem.status === 'failed') {
          console.error(`  [FAIL] ${cardItem.cardCode} -> ${cardItem.error}`);
        }
      },
    });
    console.log(`[Generate] 完成统计: 成功 ${jobState.completed}/${jobState.total}, 失败 ${jobState.failed}`);
  }

  if (args.split) {
    console.log('\n[Split 2.5D] 开始为已选定成片生成 background.png + subject.png...');
    const targets = jobState.items.filter(
      (i) => i.status === 'completed' && (!filterIds || filterIds.includes(i.cardCode.toUpperCase()))
    );
    for (const item of targets) {
      try {
        const res = await splitLayersForBatchCard({
          jobId: jobState.jobId,
          cardCode: item.cardCode,
          selectedCandidateUrl: item.selectedCandidateUrl,
          imageSize: args.size,
        });
        console.log(`  [OK] ${res.cardCode} 双层切片完成 (${res.engine})`);
      } catch (err) {
        console.error(`  [FAIL] ${item.cardCode} 拆层失败: ${err?.message || err}`);
      }
    }
  }

  if (args.commit) {
    console.log(`\n[Commit] 正在将已生成卡片写入 uploads/ 与 db.json (mode=${args.mode})...`);
    const dbOps = createStandaloneDbOps();
    const res = commitBatchJobToDb({
      jobId: jobState.jobId,
      mode: args.mode,
      dbOps,
    });
    console.log(`[Commit] 入库成功: ${res.importedCount} 张入库, ${res.skippedCount} 张跳过`);
  }

  console.log(`\n任务结束。如需断点续传或补充拆层/入库，请携带参数: --job ${jobState.jobId}`);
}

main().catch((err) => {
  console.error('\n[FATAL]', err?.message || err);
  process.exit(1);
});
