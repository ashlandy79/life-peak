import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import multer from 'multer';
import {
  loadDatabase,
  saveDatabase,
  createDatabaseSnapshot,
  rollbackFromSnapshot,
  findAssetReferences,
  validateBackupDatabase,
  UPLOADS_DIR,
  DATA_DIR,
  type DatabaseSchema,
} from './db';
import { inspectImageFile } from './imageHelper';
import { DEFAULT_TCG_PARAMETERS } from '../src/core/parameters';
import { inspectIpRefs } from './services/ipRefs.mjs';
import { hasConfiguredGeminiKey } from './services/geminiImageService.mjs';
import {
  DEFAULT_BATCH_JOBS_DIR,
  DEFAULT_IMPORTS_DIR,
  DEFAULT_IP_REFS_DIR,
  commitBatchJobToDb,
  createBatchJobFromCsv,
  expandPromptsForJob,
  listBatchJobs,
  loadBatchJob,
  runBatchGeneration,
  selectCandidateForCard,
  splitLayersForBatchCard,
  updateBatchJobRows,
} from './services/batchJobEngine.mjs';

const _appModuleDir =
  typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(_appModuleDir, '../.env') });
import type {
  AssetRecord,
  AssetType,
  CardDefinition,
  CardTemplate,
  DigitalPackDefinition,
  FrameTemplate,
  Scene3DTemplate,
  TagLibraryItem,
} from '../src/core/lifepackTypes';

const app = express();

// ============================================================================
// 0. 安全配置：环境感知的 CORS 白名单与管理端身份认证
// ============================================================================
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:8081',
      'http://127.0.0.1:8081',
      'http://localhost:3000',
      'http://localhost:3001',
    ];

app.use(
  cors({
    origin: (origin, callback) => {
      // 允许同源请求 / curl / 移动端 Native 请求 (无 Origin 头)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);

      // 非生产环境下允许 localhost / 127.0.0.1 / 局域网开发调试 IP
      if (process.env.NODE_ENV !== 'production') {
        const isLocalNetwork = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(
          origin
        );
        if (isLocalNetwork) {
          return callback(null, true);
        }
      }

      return callback(new Error(`CORS 策略拦截了未授权来源: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-lifepack-admin-token'],
  })
);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

/**
 * 管理操作授权校验中间件
 */
function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const adminToken = process.env.ADMIN_API_TOKEN;

  // 开发环境下若未强制设置 ADMIN_API_TOKEN，支持无感联调
  if (!adminToken && process.env.NODE_ENV !== 'production') {
    return next();
  }

  const customToken = req.headers['x-lifepack-admin-token'];
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  const providedToken =
    (typeof customToken === 'string' ? customToken : undefined) || bearerToken;

  if (!providedToken || (adminToken && providedToken !== adminToken)) {
    res.status(401).json({
      error: '未经授权的管理端操作，请提供有效的管理员凭证',
      code: 'UNAUTHORIZED',
    });
    return;
  }

  next();
}

// 静态提供上传的图片资源、固定 IP 参考图、批处理预览图及固定资产投放目录 (public/cards, public/models)
const PUBLIC_DIR = path.resolve(_appModuleDir, '../public');
const PUBLIC_CARDS_DIR = path.resolve(PUBLIC_DIR, 'cards');
const PUBLIC_MODELS_DIR = path.resolve(PUBLIC_DIR, 'models');
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/ip-refs', express.static(DEFAULT_IP_REFS_DIR));
app.use('/batch-files', express.static(DEFAULT_BATCH_JOBS_DIR));
app.use('/cards', express.static(PUBLIC_CARDS_DIR));
app.use('/models', express.static(PUBLIC_MODELS_DIR));

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// 配置 multer 接收上传图片
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 30 * 1024 * 1024 }, // 最大 30MB
});

const modelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 }, // 3D GLB 最大 120MB
});

// 健康检查
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// ============================================================================
// 1. 基础元数据 (系列 / 分类 / IP 角色)
// ============================================================================
app.get('/api/meta', (_req: Request, res: Response) => {
  const db = loadDatabase();
  res.json({
    series: db.series,
    categories: db.categories,
    characters: db.characters,
  });
});

// ============================================================================
// 2. 素材库 (Assets)
// ============================================================================
app.get('/api/assets', (req: Request, res: Response) => {
  const db = loadDatabase();
  const { type } = req.query;
  let list = db.assets;
  if (type && typeof type === 'string') {
    list = list.filter((a) => a.assetType === type);
  }
  res.json(list);
});

// 上传单个文件：严格校验文件签名魔数、真实尺寸与像素上限，校验失败自动清理临时文件
app.post(
  '/api/assets/upload',
  requireAdminAuth,
  upload.single('file'),
  (req: Request, res: Response): void => {
    if (!req.file) {
      res.status(400).json({ error: '未接收到上传文件', code: 'MISSING_FILE' });
      return;
    }

    const filePath = req.file.path;
    const meta = inspectImageFile(filePath);

    // 文件验证不通过时，立即清理落盘的垃圾文件，严防脏数据入库
    if (!meta.ok) {
      try {
        fs.unlinkSync(filePath);
      } catch (unlinkErr) {
        console.error('清理非法上传文件失败:', unlinkErr);
      }
      res.status(400).json({ error: meta.reason, code: 'INVALID_IMAGE' });
      return;
    }

    const assetType = (req.body.assetType as AssetType) || 'OTHER';
    const customName = req.body.name || req.file.originalname;

    const record: AssetRecord = {
      id: `asset-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      name: customName,
      assetType,
      mimeType: meta.mimeType,
      width: meta.width,
      height: meta.height,
      hasAlpha: meta.hasAlpha,
      fileSize: meta.fileSize,
      version: 1,
      sourceFileName: req.file.originalname,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      validationStatus: meta.hasAlpha || assetType === 'BACKGROUND' ? 'PASSED' : 'WARNING',
      validationMessages:
        !meta.hasAlpha && assetType === 'SUBJECT'
          ? ['主体未检测到透明 Alpha 通道，旋转时可能无法正常镂空']
          : [],
      storageKey: req.file.filename,
      url: `/uploads/${req.file.filename}`,
    };

    const db = loadDatabase();
    db.assets.unshift(record);
    saveDatabase(db);

    res.json(record);
  }
);

// 上传 3D 模型 (.glb / .gltf) 并持久化到固定目录 public/cards/<cardCode>/ 或 public/models/uploads/
app.post(
  '/api/assets/upload-model',
  requireAdminAuth,
  modelUpload.single('file'),
  (req: Request, res: Response): void => {
    if (!req.file) {
      res.status(400).json({ error: '未接收到 3D 模型文件', code: 'MISSING_MODEL_FILE' });
      return;
    }
    const origName = req.file.originalname || 'model.glb';
    const ext = path.extname(origName).toLowerCase();
    if (ext !== '.glb' && ext !== '.gltf') {
      res.status(400).json({ error: '仅支持 .glb 或 .gltf 格式的 3D 模型', code: 'INVALID_MODEL_EXT' });
      return;
    }
    const cardCode = String(req.body.cardCode || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const kind = String(req.body.kind || 'model').trim().toLowerCase(); // 'model' | 'diorama'

    let targetDir: string;
    let fileName: string;
    let publicUrl: string;

    if (cardCode) {
      targetDir = path.resolve(PUBLIC_CARDS_DIR, cardCode);
      fileName = kind === 'diorama' ? `diorama${ext}` : `model${ext}`;
      publicUrl = `/cards/${cardCode}/${fileName}`;
    } else {
      targetDir = path.resolve(PUBLIC_MODELS_DIR, 'uploads');
      fileName = `${kind}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      publicUrl = `/models/uploads/${fileName}`;
    }

    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.resolve(targetDir, fileName), req.file.buffer);
    res.json({
      url: publicUrl,
      fileName,
      size: req.file.size,
      kind,
    });
  }
);

// 允许通过 Base64 DataURL 保存生成的预览图/缩略图：严格解码与签名检查
app.post('/api/assets/dataurl', requireAdminAuth, (req: Request, res: Response): void => {
  const { dataUrl, name, assetType = 'PREVIEW' } = req.body;
  if (!dataUrl || typeof dataUrl !== 'string') {
    res.status(400).json({ error: '无效的 dataUrl', code: 'INVALID_DATAURL' });
    return;
  }

  const matches = dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
  if (!matches || matches.length !== 3) {
    res.status(400).json({ error: 'DataURL 格式不合法', code: 'INVALID_DATAURL_FORMAT' });
    return;
  }

  const buffer = Buffer.from(matches[2], 'base64');
  if (buffer.length === 0 || buffer.length > 25 * 1024 * 1024) {
    res.status(400).json({ error: 'DataURL 图像大小超出限制或为空', code: 'FILE_SIZE_LIMIT' });
    return;
  }

  const filename = `preview-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.png`;
  const filePath = path.resolve(UPLOADS_DIR, filename);

  fs.writeFileSync(filePath, buffer);
  const meta = inspectImageFile(filePath);

  if (!meta.ok) {
    try {
      fs.unlinkSync(filePath);
    } catch {}
    res.status(400).json({ error: meta.reason, code: 'INVALID_IMAGE' });
    return;
  }

  const record: AssetRecord = {
    id: `asset-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    name: name || filename,
    assetType,
    mimeType: meta.mimeType,
    width: meta.width,
    height: meta.height,
    hasAlpha: meta.hasAlpha,
    fileSize: meta.fileSize,
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    validationStatus: 'PASSED',
    validationMessages: [],
    storageKey: filename,
    url: `/uploads/${filename}`,
  };

  const db = loadDatabase();
  db.assets.unshift(record);
  saveDatabase(db);

  res.json(record);
});

// 删除素材（集中全量检查卡片、卡包、模板等所有引用字段）
app.delete('/api/assets/:id', requireAdminAuth, (req: Request, res: Response): void => {
  const { id } = req.params;
  const db = loadDatabase();

  const references = findAssetReferences(db, id);
  if (references.length > 0) {
    res.status(400).json({
      error: '该素材正在被引用，无法删除',
      code: 'ASSET_IN_USE',
      references,
      referencingCards: references
        .filter((r) => r.resourceType === 'card')
        .map((c) => ({ id: c.id, code: c.code, title: c.title, field: c.field })),
      referencingPacks: references
        .filter((r) => r.resourceType === 'pack')
        .map((p) => ({ id: p.id, code: p.code, title: p.title, field: p.field })),
      referencingTemplates: references
        .filter((r) => r.resourceType === 'template')
        .map((t) => ({ id: t.id, code: t.code, title: t.title, field: t.field })),
    });
    return;
  }

  const asset = db.assets.find((a) => a.id === id);
  if (asset && asset.storageKey) {
    const filePath = path.resolve(UPLOADS_DIR, asset.storageKey);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        console.error('删除文件失败:', err);
      }
    }
  }

  db.assets = db.assets.filter((a) => a.id !== id);
  saveDatabase(db);
  res.json({ success: true });
});

// ============================================================================
// 3. 卡片管理 (Cards)
// ============================================================================
function enrichCardWithAssetUrls(card: CardDefinition, assetMap: Map<string, AssetRecord>): CardDefinition {
  const v = card.visual || ({} as any);
  const rc = (v.renderConfig || {}) as any;
  const resolveId = (id?: string | null) => (id ? assetMap.get(id)?.url || (id.startsWith('/') || id.startsWith('http') ? id : undefined) : undefined);

  const backgroundUrl = rc.backgroundUrl || resolveId(v.backgroundAssetId);
  const subjectUrl = rc.subjectUrl || resolveId(v.subjectAssetId);
  const structureUrl = rc.structureUrl || resolveId(v.foregroundOccluderAssetId);
  const thumbnailUrl = rc.thumbnailUrl || resolveId(v.compositePreviewAssetId) || resolveId(v.thumbnailAssetId);

  return {
    ...card,
    visual: {
      ...v,
      renderConfig: {
        ...rc,
        ...(backgroundUrl ? { backgroundUrl } : {}),
        ...(subjectUrl ? { subjectUrl } : {}),
        ...(structureUrl ? { structureUrl } : {}),
        ...(thumbnailUrl ? { thumbnailUrl } : {}),
      },
    },
  };
}

app.get('/api/cards', (req: Request, res: Response) => {
  const db = loadDatabase();
  const { search, series, status } = req.query;
  let list = db.cards;

  if (search && typeof search === 'string') {
    const q = search.toLowerCase();
    list = list.filter(
      (c) =>
        c.cardCode.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.internalName.toLowerCase().includes(q) ||
        c.task.description.toLowerCase().includes(q)
    );
  }

  if (series && typeof series === 'string') {
    list = list.filter((c) => c.seriesId === series);
  }

  if (status && typeof status === 'string') {
    list = list.filter((c) => c.status === status);
  }

  const assetMap = new Map(db.assets.map((a) => [a.id, a]));
  res.json(list.map((c) => enrichCardWithAssetUrls(c, assetMap)));
});

app.get('/api/cards/:id', (req: Request, res: Response): void => {
  const db = loadDatabase();
  const card = db.cards.find((c) => c.id === req.params.id);
  if (!card) {
    res.status(404).json({ error: '卡片不存在', code: 'CARD_NOT_FOUND' });
    return;
  }
  const assetMap = new Map(db.assets.map((a) => [a.id, a]));
  res.json(enrichCardWithAssetUrls(card, assetMap));
});

app.post('/api/cards/batch-import', requireAdminAuth, (req: Request, res: Response): void => {
  const { cards: incomingCards, mode = 'skip' } = req.body || {};
  if (!Array.isArray(incomingCards) || incomingCards.length === 0) {
    res.status(400).json({ error: '请提供非空的卡片导入数组 (cards)', code: 'EMPTY_BATCH' });
    return;
  }

  const db = loadDatabase();
  const snapshotPath = createDatabaseSnapshot();

  const CATEGORY_META: Record<string, { id: string; label: string; badge: 'food' | 'travel' | 'social' | 'night' | 'self' | 'emotion' }> = {
    food: { id: 'category-food', label: '食物', badge: 'food' },
    travel: { id: 'category-travel', label: '出行', badge: 'travel' },
    social: { id: 'category-social', label: '社交', badge: 'social' },
    night: { id: 'category-night', label: '夜间', badge: 'night' },
    self: { id: 'category-self', label: '自我', badge: 'self' },
    emotion: { id: 'category-emotion', label: '情绪', badge: 'emotion' },
  };

  const TAG_ICON_MAP: Record<string, 'door' | 'social' | 'absurd' | 'food' | 'travel' | 'night' | 'self' | 'emotion' | 'sparkle'> = {
    出门: 'door',
    社交: 'social',
    荒谬: 'absurd',
    食物: 'food',
    出行: 'travel',
    夜间: 'night',
    自我: 'self',
    情绪: 'emotion',
    奇遇: 'sparkle',
  };

  const persistDataUrlAsset = (
    dataUrl: string | undefined,
    assetType: AssetType,
    name: string
  ): AssetRecord | null => {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const matches = dataUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return null;
    const buffer = Buffer.from(matches[2], 'base64');
    if (buffer.length === 0 || buffer.length > 30 * 1024 * 1024) return null;

    const ext = matches[1].includes('jpeg') ? '.jpg' : matches[1].includes('webp') ? '.webp' : '.png';
    const filename = `batch-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const filePath = path.resolve(UPLOADS_DIR, filename);
    fs.writeFileSync(filePath, buffer);
    const meta = inspectImageFile(filePath);
    if (!meta.ok) {
      try {
        fs.unlinkSync(filePath);
      } catch {}
      return null;
    }

    const record: AssetRecord = {
      id: `asset-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      name,
      assetType,
      mimeType: meta.mimeType,
      width: meta.width,
      height: meta.height,
      hasAlpha: meta.hasAlpha,
      fileSize: meta.fileSize,
      version: 1,
      sourceFileName: name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      validationStatus: 'PASSED',
      validationMessages: [],
      storageKey: filename,
      url: `/uploads/${filename}`,
    };
    db.assets.unshift(record);
    return record;
  };

  const splitCsvList = (val: any): string[] => {
    if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
    if (typeof val === 'string') {
      return val
        .split(/[,，|]/)
        .map((x) => x.trim())
        .filter(Boolean);
    }
    return [];
  };

  const parsePillTags = (rawTags: any) => {
    const items = splitCsvList(rawTags);
    return items.slice(0, 3).map((entry, idx) => {
      const [rawLabel, rawStars] = entry.split(/[:：]/);
      const label = (rawLabel || '奇遇').trim();
      const stars = Math.min(5, Math.max(1, Number(rawStars) || 4));
      return {
        id: `tag-batch-${idx}-${label}`,
        icon: TAG_ICON_MAP[label] || 'sparkle',
        label,
        stars,
      };
    });
  };

  const created: string[] = [];
  const updated: string[] = [];
  const skipped: string[] = [];
  const failed: { cardCode: string; reason: string }[] = [];

  try {
    for (const raw of incomingCards) {
      const cardCode = String(raw.cardCode || '').trim();
      const title = String(raw.title || '').trim();
      if (!cardCode || !title) {
        failed.push({ cardCode: cardCode || '(缺失)', reason: '缺少必填字段 cardCode 或 title' });
        continue;
      }

      const existingIdx = db.cards.findIndex((c) => c.cardCode.toLowerCase() === cardCode.toLowerCase());
      if (existingIdx !== -1 && mode !== 'overwrite') {
        skipped.push(cardCode);
        continue;
      }

      const catKey = String(raw.primaryCategory || raw.category || 'food').toLowerCase().trim();
      const catInfo = CATEGORY_META[catKey] || CATEGORY_META.food;

      const tierRaw = String(raw.tier || 'rare').toLowerCase().trim();
      const tier: 'common' | 'advanced' | 'rare' =
        tierRaw === 'common' || tierRaw === 'advanced' || tierRaw === 'rare' ? tierRaw : 'rare';

      const matchedTemplate =
        (db.frames || []).find((f) => f.rarityTier === tier) || (db.frames || [])[0] || null;

      const rimColor =
        matchedTemplate?.rimColor ||
        (tier === 'common' ? 'silver' : tier === 'advanced' ? 'gold' : 'pearl-blue');
      const rarityText =
        tier === 'common'
          ? 'COMMON · LIFE EVENT'
          : tier === 'advanced'
            ? 'ADVANCED · LIFE EVENT'
            : 'RARE · LIFE EVENT';

      // 可选落盘批量上传的图层（支持 V1 2~3 层拆图：background / midground / subject / structure）
      const bgAsset = persistDataUrlAsset(raw.backgroundDataUrl, 'BACKGROUND', `${cardCode}_background.png`);
      const midAsset = persistDataUrlAsset(raw.midgroundDataUrl, 'FOREGROUND_ACCENT', `${cardCode}_midground.png`);
      const subjectAsset = persistDataUrlAsset(raw.subjectDataUrl, 'SUBJECT', `${cardCode}_subject.png`);
      const structureAsset = persistDataUrlAsset(raw.structureDataUrl, 'OTHER', `${cardCode}_structure.png`);
      const thumbAsset = persistDataUrlAsset(raw.thumbnailDataUrl, 'PREVIEW', `${cardCode}_preview.png`);

      const pillTags = parsePillTags(raw.tags);
      const stepsArr = Array.isArray(raw.steps)
        ? raw.steps
        : String(raw.steps || '')
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean);

      const variantText = String(raw.characterEventVariant || '').trim();
      const coreTaskMatch = variantText.match(/原任务核心不变[：:]([^；;。]+)/);
      const criteriaMatch = variantText.match(/完成标志是([^。]+)/);

      const mainTaskText = String(
        raw.taskText ||
          raw.taskMainText ||
          raw.rawCsvTaskText ||
          raw.task?.title ||
          (coreTaskMatch ? coreTaskMatch[1].trim() : '') ||
          title
      ).replace(/\\n/g, '\n');
      const subTaskText = String(
        raw.rawCsvFallbackNote || raw.taskSubText || raw.task?.description || variantText || ''
      );
      const parsedAlts = splitCsvList(raw.alternatives);
      const fallbackPlan = String(raw.fallbackPlan || parsedAlts[0] || '').trim();
      const safetyNotes = String(raw.safetyNotes || '').trim();
      const fullTaskDesc = [subTaskText, fallbackPlan ? `平替方案：${fallbackPlan}` : '']
        .filter(Boolean)
        .join('\n');

      const indoorOutdoorRaw = String(raw.indoorOutdoor || '').toLowerCase().trim();
      const mobility = String(raw.mobility || 'nearby').toLowerCase();
      const locationEnum =
        indoorOutdoorRaw === 'indoor' || mobility === 'still'
          ? 'INDOOR'
          : indoorOutdoorRaw === 'outdoor' || mobility === 'explore'
            ? 'OUTDOOR'
            : 'ANY';

      const budgetRaw = String(raw.budgetLevel || '').toLowerCase().trim();
      const reqPurchase =
        raw.requiresPurchase === true ||
        String(raw.requiresPurchase).toLowerCase() === 'true' ||
        budgetRaw === 'low' ||
        budgetRaw === 'optional' ||
        budgetRaw === 'medium';

      const socialRaw = String(raw.socialIntensity || '').toLowerCase().trim();
      const reqStranger =
        raw.requiresStrangerInteraction === true ||
        String(raw.requiresStrangerInteraction).toLowerCase() === 'true' ||
        socialRaw === 'social' ||
        socialRaw === 'bold';
      const socialIntensityEnum = reqStranger ? 'BOLD' : socialRaw === 'light' ? 'LIGHT' : 'NONE';
      const estMinutes = Math.max(1, Number(raw.estimatedMinutes) || 15);

      const rawImagePrompt = String(raw.flowGeneratePrompt || raw.imagePrompt || '').trim();
      const imagePromptParts = [raw.subjectDesc, raw.backgroundDesc, raw.lightingPalette]
        .map((x) => (x ? String(x).trim() : ''))
        .filter(Boolean);

      const cardNumberMatch = cardCode.match(/(\d+)$/);
      const shortNum = cardNumberMatch ? `#${cardNumberMatch[1].slice(-4).padStart(3, '0')}` : cardCode;

      const existingCard = existingIdx !== -1 ? db.cards[existingIdx] : null;
      const nowIso = new Date().toISOString();

      const CHAR_NAME_MAP: Record<string, string> = {
        蘑乐: 'molo',
        云梦: 'yunmeng',
        蓝莓: 'lanmei',
        水滴: 'shuidi',
      };
      const charName = String(raw.characterName || '').trim();
      const hasCharInArt =
        raw.hasCharacterInArt === undefined || String(raw.hasCharacterInArt).trim() === ''
          ? true
          : String(raw.hasCharacterInArt).toLowerCase() === 'true';
      const primaryCharId = String(
        raw.characterId || (hasCharInArt ? CHAR_NAME_MAP[charName] || '' : '')
      ).trim();
      const secondaryCharIds = splitCsvList(raw.secondaryCharacterIds);
      const charIds = hasCharInArt ? [primaryCharId, ...secondaryCharIds].filter(Boolean) : [];
      const charMbti = String(raw.characterMbti || '').trim();
      const rawEditorial = String(raw.editorialStatus || 'approved').toLowerCase().trim();
      const editorialStatus: 'draft' | 'review' | 'approved' | 'deprecated' =
        rawEditorial === 'draft' ||
        rawEditorial === 'review' ||
        rawEditorial === 'approved' ||
        rawEditorial === 'deprecated'
          ? rawEditorial
          : 'approved';
      const assetVersion = Math.max(1, Number(raw.assetVersion) || existingCard?.assetVersion || 1);
      const tierLevel = String(raw.tierLevel || (tier === 'rare' ? 'L3' : tier === 'advanced' ? 'L2' : 'L1')).trim();
      const tierNameZh = String(raw.tierNameZh || (tier === 'rare' ? '稀有' : tier === 'advanced' ? '高级' : '普通')).trim();

      const explicitReq3d =
        raw.requires3DModel !== undefined && String(raw.requires3DModel).trim() !== ''
          ? String(raw.requires3DModel).toLowerCase() === 'true'
          : null;
      const effectiveNeeds3d =
        explicitReq3d !== null
          ? explicitReq3d
          : typeof matchedTemplate?.requires3dModel === 'boolean'
          ? matchedTemplate.requires3dModel
          : tier === 'rare';
      const defaultPackId =
        raw.packTemplateId || matchedTemplate?.defaultPackTemplateId || db.packs?.[0]?.id || null;
      const defaultScene3dId = effectiveNeeds3d
        ? raw.scene3dTemplateId ||
          matchedTemplate?.defaultScene3dTemplateId ||
          db.scene3dTemplates?.[0]?.id ||
          'scene3d-desk'
        : null;

      const autoTags = [
        catInfo.label,
        charName ? `${charName}${charMbti ? `·${charMbti}` : ''}` : '',
        `${tierLevel}${tierNameZh}`,
        raw.model3DPriority ? `${raw.model3DPriority}-3D手办` : '',
      ].filter(Boolean);
      const resolvedTags = pillTags.length > 0 ? pillTags.map((t) => `${t.label} ${t.stars}`) : autoTags;

      const builtCard: CardDefinition = {
        schemaVersion: '1.0.0',
        id: existingCard?.id || `card-${cardCode.toLowerCase()}`,
        cardCode,
        internalName: charName
          ? `${cardCode} ${title} · ${charName}${charMbti ? ` (${charMbti})` : ''}`
          : title,
        title,
        subtitle: mainTaskText,
        description: String(raw.quote || raw.resonanceHook || variantText || subTaskText || title),
        locale: 'zh-CN',
        seriesId:
          raw.seriesId ||
          (catKey === 'night' ? 'series-night' : db.series?.[0]?.id || 'series-life-moments'),
        primaryCategoryId: catInfo.id,
        tags: resolvedTags,
        characterIds: charIds.length > 0 ? charIds : db.characters?.[0]?.id ? [db.characters[0].id] : [],
        frameTemplateId: matchedTemplate?.id || null,
        packTemplateId: existingCard?.packTemplateId || defaultPackId,
        scene3dTemplateId: existingCard?.scene3dTemplateId || defaultScene3dId,
        requires3dOverride: explicitReq3d,
        productionSpec: {
          tierLevel,
          tierNameZh,
          characterId: primaryCharId || undefined,
          characterName: charName || undefined,
          characterMbti: charMbti || undefined,
          secondaryCharacterIds: secondaryCharIds.length > 0 ? secondaryCharIds : undefined,
          secondaryCharacterNames: splitCsvList(raw.secondaryCharacterNames),
          characterEventVariant: variantText || undefined,
          compositionType: String(raw.compositionType || '').trim() || undefined,
          cameraAngle: String(raw.cameraAngle || '').trim() || undefined,
          actionDesign: String(raw.actionDesign || '').trim() || undefined,
          subjectDesc: String(raw.subjectDesc || '').trim() || undefined,
          backgroundDesc: String(raw.backgroundDesc || '').trim() || undefined,
          imagePrompt: rawImagePrompt || imagePromptParts.join(' | ') || undefined,
          negativePrompt: String(raw.negativePrompt || '').trim() || undefined,
          model3DPriority: String(raw.model3DPriority || '').trim() || undefined,
          model3DSpec: String(raw.model3DSpec || '').trim() || undefined,
          sourceImage: String(raw.sourceImage || '').trim() || undefined,
          imageStatus: String(raw.imageStatus || '').trim() || undefined,
          promptVersion: String(raw.promptVersion || '').trim() || undefined,
        },
        status: existingCard?.status || (editorialStatus === 'approved' ? 'READY_FOR_EXPORT' : 'DRAFT'),
        editorialStatus,
        assetVersion,
        version: existingCard ? (existingCard.version || 1) + 1 : 1,
        contextMatch: {
          weatherSuitability: splitCsvList(raw.weather || 'any') as any,
          timeSlots: splitCsvList(raw.timeSlots || (catKey === 'night' ? 'evening,late_night' : 'any')) as any,
          moodTags: splitCsvList(raw.moodTags || 'any') as any,
          mbtiAffinity: splitCsvList(raw.mbtiAffinity || charMbti),
          locationType: (mobility === 'still' ? ['home', 'indoor'] : mobility === 'explore' ? ['outdoor'] : ['any']) as any,
          hotTopicTag: String(raw.pressureFit || title),
          hotTopicSource: String(raw.resonanceHook || ''),
          imagePrompt: rawImagePrompt || imagePromptParts.join(' | '),
        },
        task: {
          title: mainTaskText,
          description: fullTaskDesc || subTaskText,
          steps: stepsArr.length > 0 ? stepsArr : [mainTaskText, criteriaMatch ? `完成标志：${criteriaMatch[1].trim()}` : '按照卡片指引完成本次生活小奇遇'],
          completionCriteria: criteriaMatch
            ? criteriaMatch[1].trim()
            : '完成任务或在心境中完成平替动作即可解封入册。',
          estimatedMinutes: estMinutes,
          difficulty: tier === 'common' ? 'LIGHT' : tier === 'advanced' ? 'NORMAL' : 'BOLD',
          locationType: locationEnum,
          budgetLevel: reqPurchase ? 'LOW' : 'FREE',
          socialIntensity: socialIntensityEnum,
          safetyNotes: safetyNotes || undefined,
          alternatives: parsedAlts.length > 0 ? parsedAlts : fallbackPlan ? [fallbackPlan] : undefined,
          fallbackPlan: fallbackPlan || undefined,
          completionTitle: `${title} · 解封完成！`,
          completionMessage: String(raw.quote || '今天的生活多了一枚闪光的切片。'),
          blessingTexts: raw.resonanceHook ? [String(raw.resonanceHook)] : [],
          recordPrompt: String(raw.recordPrompt || '这一刻你的脑袋里飘过了什么念头？'),
          recordOptions: ['TEXT', 'IMAGE'],
          recordRequired: false,
          allowCollectWithoutRecord: true,
          defaultRecordVisibility: 'PRIVATE',
          requiresPurchase: reqPurchase,
          requiresStrangerInteraction: reqStranger,
        },
        visual: {
          canvasWidth: existingCard?.visual?.canvasWidth || 1200,
          canvasHeight: existingCard?.visual?.canvasHeight || 1600,
          aspectRatio: '3:4',
          sourceImageAssetId: existingCard?.visual?.sourceImageAssetId || null,
          backgroundAssetId: bgAsset?.id || raw.backgroundAssetId || existingCard?.visual?.backgroundAssetId || null,
          midgroundAssetId: midAsset?.id || raw.midgroundAssetId || existingCard?.visual?.midgroundAssetId || null,
          subjectAssetId: subjectAsset?.id || raw.subjectAssetId || existingCard?.visual?.subjectAssetId || null,
          foregroundOccluderAssetId: structureAsset?.id || raw.structureAssetId || existingCard?.visual?.foregroundOccluderAssetId || null,
          foregroundAccentAssetId: existingCard?.visual?.foregroundAccentAssetId || null,
          model3dUrl: existingCard?.visual?.model3dUrl || null,
          dioramaBaseUrl: existingCard?.visual?.dioramaBaseUrl || null,
          frameAssetSnapshotId: matchedTemplate?.id || null,
          stylePresetId: 'style-holo-collectible',
          compositePreviewAssetId: thumbAsset?.id || existingCard?.visual?.compositePreviewAssetId || null,
          thumbnailAssetId: thumbAsset?.url || bgAsset?.url || existingCard?.visual?.thumbnailAssetId || null,
          cardBackTemplateId: existingCard?.visual?.cardBackTemplateId || null,
          renderConfig: {
            tcgParameters: {
              ...(matchedTemplate?.renderParameters || ({} as any)),
              depth: 1.15,
              rimColor,
              structureLightMode:
                matchedTemplate?.structureLightMode ||
                (tier === 'common' ? 'subtle-sun' : tier === 'advanced' ? 'tyndall-gold' : 'holo-rainbow'),
              opticalMask: matchedTemplate?.opticalMask || 'holo-rainbow',
              isSealed: false,
            },
            lifeSealMeta: {
              tier,
              enableOverlay: true,
              badgeCategory: catInfo.badge,
              badgeCustomText: catInfo.label,
              cardNumber: shortNum,
              showSealCrest: false,
              sealTitle: title,
              taskHeader: title,
              taskMainText: mainTaskText,
              taskSubText: charName ? `${charName}${charMbti ? ` · ${charMbti}` : ''} · ${criteriaMatch ? criteriaMatch[1].trim() : ''}` : subTaskText,
              tags:
                pillTags.length > 0
                  ? pillTags
                  : [
                      { id: `tag-cat-${catKey}`, icon: catInfo.badge, label: catInfo.label, stars: 5 },
                      ...(charName
                        ? [{ id: `tag-char-${primaryCharId || 'ip'}`, icon: 'self' as const, label: `${charName}${charMbti ? `·${charMbti}` : ''}`, stars: 4 }]
                        : []),
                    ],
              sectorState: 'redeemed',
              sectorCustomText: '待素材入库',
              rarityText: `${tier.toUpperCase()} · ${tierLevel} · ${tierNameZh}`,
            },
            rimColor,
            ...(bgAsset?.url ? { backgroundUrl: bgAsset.url } : {}),
            ...(subjectAsset?.url ? { subjectUrl: subjectAsset.url } : {}),
            ...(structureAsset?.url ? { structureUrl: structureAsset.url } : {}),
            ...(thumbAsset?.url ? { thumbnailUrl: thumbAsset.url } : {}),
          },
        },
        notes: raw.sourceImage ? `sourceImage: ${raw.sourceImage}` : existingCard?.notes,
        createdAt: existingCard?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      // 同步绑定至默认卡包
      if (builtCard.packTemplateId) {
        const targetPack = db.packs.find((p) => p.id === builtCard.packTemplateId);
        if (targetPack && !targetPack.linkedCardIds.includes(builtCard.id)) {
          targetPack.linkedCardIds.push(builtCard.id);
        }
      }

      if (existingIdx !== -1) {
        db.cards[existingIdx] = builtCard;
        updated.push(cardCode);
      } else {
        db.cards.unshift(builtCard);
        created.push(cardCode);
      }
    }

    saveDatabase(db);
    res.json({
      success: true,
      summary: {
        total: incomingCards.length,
        createdCount: created.length,
        updatedCount: updated.length,
        skippedCount: skipped.length,
        failedCount: failed.length,
      },
      created,
      updated,
      skipped,
      failed,
    });
  } catch (err: any) {
    rollbackFromSnapshot(snapshotPath);
    res.status(500).json({
      error: `批量导入失败并已自动回滚: ${err?.message || '未知错误'}`,
      code: 'BATCH_IMPORT_FAILED',
    });
  }
});

app.post('/api/cards', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  const newCard: CardDefinition = req.body;

  if (!newCard.cardCode || !newCard.title) {
    res.status(400).json({ error: '卡片编号和标题为必填字段', code: 'INVALID_PARAMS' });
    return;
  }

  // 编号重复性检查
  if (db.cards.some((c) => c.cardCode.toLowerCase() === newCard.cardCode.toLowerCase())) {
    res.status(400).json({ error: `卡片业务编号 ${newCard.cardCode} 已存在，请使用唯一编号`, code: 'DUPLICATE_CARD_CODE' });
    return;
  }

  newCard.id = newCard.id || `card-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  newCard.version = 1;
  newCard.createdAt = new Date().toISOString();
  newCard.updatedAt = new Date().toISOString();

  db.cards.unshift(newCard);
  saveDatabase(db);
  res.json(newCard);
});

app.put('/api/cards/:id', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  const index = db.cards.findIndex((c) => c.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: '卡片不存在', code: 'CARD_NOT_FOUND' });
    return;
  }

  const existing = db.cards[index];
  const updated: CardDefinition = {
    ...existing,
    ...req.body,
    id: existing.id,
    version: (existing.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  };

  db.cards[index] = updated;
  saveDatabase(db);
  res.json(updated);
});

app.post('/api/cards/:id/clone', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  const source = db.cards.find((c) => c.id === req.params.id);
  if (!source) {
    res.status(404).json({ error: '源卡片不存在', code: 'CARD_NOT_FOUND' });
    return;
  }

  // 自动生成唯一衍生编号
  let nextNum = db.cards.length + 1;
  let newCode = `LP-${String(nextNum).padStart(4, '0')}`;
  while (db.cards.some((c) => c.cardCode === newCode)) {
    nextNum++;
    newCode = `LP-${String(nextNum).padStart(4, '0')}`;
  }

  const cloned: CardDefinition = {
    ...JSON.parse(JSON.stringify(source)),
    id: `card-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    cardCode: newCode,
    title: `${source.title} (副本)`,
    status: 'DRAFT',
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.cards.unshift(cloned);
  saveDatabase(db);
  res.json(cloned);
});

app.delete('/api/cards/:id', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  // 修复旧版 cardPool 字段残留 Bug：删除卡片时自动清理卡包 linkedCardIds 中的悬空引用
  for (const p of db.packs || []) {
    if (Array.isArray(p.linkedCardIds) && p.linkedCardIds.includes(req.params.id)) {
      p.linkedCardIds = p.linkedCardIds.filter((cid) => cid !== req.params.id);
    }
  }

  db.cards = db.cards.filter((c) => c.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// ============================================================================
// 4. 数字卡包管理 (Digital Packs)
// ============================================================================
app.get('/api/packs', (_req: Request, res: Response) => {
  const db = loadDatabase();
  res.json(db.packs);
});

app.get('/api/packs/:id', (req: Request, res: Response): void => {
  const db = loadDatabase();
  const pack = db.packs.find((p) => p.id === req.params.id);
  if (!pack) {
    res.status(404).json({ error: '卡包不存在', code: 'PACK_NOT_FOUND' });
    return;
  }
  res.json(pack);
});

app.post('/api/packs', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  const newPack: DigitalPackDefinition = req.body;

  if (db.packs.some((p) => p.packCode.toLowerCase() === (newPack.packCode || '').toLowerCase())) {
    res.status(400).json({ error: `卡包编号 ${newPack.packCode} 已存在`, code: 'DUPLICATE_PACK_CODE' });
    return;
  }

  newPack.id = newPack.id || `pack-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  newPack.version = 1;
  newPack.createdAt = new Date().toISOString();
  newPack.updatedAt = new Date().toISOString();

  db.packs.unshift(newPack);
  saveDatabase(db);
  res.json(newPack);
});

app.put('/api/packs/:id', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  const index = db.packs.findIndex((p) => p.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: '卡包不存在', code: 'PACK_NOT_FOUND' });
    return;
  }

  const existing = db.packs[index];
  const updated: DigitalPackDefinition = {
    ...existing,
    ...req.body,
    id: existing.id,
    version: (existing.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  };

  db.packs[index] = updated;
  saveDatabase(db);
  res.json(updated);
});

app.delete('/api/packs/:id', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  db.packs = db.packs.filter((p) => p.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// ============================================================================
// 5. 卡片模板与边框模组 (Templates / Frames)
// ============================================================================
const handleGetTemplates = (_req: Request, res: Response) => {
  const db = loadDatabase();
  res.json(db.frames || []);
};

const handleGetTemplate = (req: Request, res: Response): void => {
  const db = loadDatabase();
  const template = (db.frames || []).find((f) => f.id === req.params.id);
  if (!template) {
    res.status(404).json({ error: '模板不存在', code: 'TEMPLATE_NOT_FOUND' });
    return;
  }
  res.json(template);
};

const handleCreateTemplate = (req: Request, res: Response): void => {
  const db = loadDatabase();
  const newTemplate: CardTemplate = req.body;

  newTemplate.id = newTemplate.id || `tpl-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  newTemplate.version = 1;
  newTemplate.createdAt = new Date().toISOString();
  newTemplate.updatedAt = new Date().toISOString();

  db.frames = db.frames || [];
  db.frames.unshift(newTemplate);
  saveDatabase(db);
  res.json(newTemplate);
};

const handleUpdateTemplate = (req: Request, res: Response): void => {
  const db = loadDatabase();
  db.frames = db.frames || [];
  const index = db.frames.findIndex((f) => f.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: '模板不存在', code: 'TEMPLATE_NOT_FOUND' });
    return;
  }

  const existing = db.frames[index];
  const updated: CardTemplate = {
    ...existing,
    ...req.body,
    id: existing.id,
    version: (existing.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  };

  db.frames[index] = updated;
  saveDatabase(db);
  res.json(updated);
};

const handleDeleteTemplate = (req: Request, res: Response): void => {
  const db = loadDatabase();
  const referencedBy = (db.cards || []).filter((c) => c.frameTemplateId === req.params.id);
  if (referencedBy.length > 0) {
    res.status(400).json({
      error: '该模板正在被以下卡片使用，无法直接删除，建议将其状态设为归档',
      code: 'TEMPLATE_IN_USE',
      referencedCards: referencedBy.map((c) => ({ id: c.id, code: c.cardCode, title: c.title })),
    });
    return;
  }

  db.frames = (db.frames || []).filter((f) => f.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
};

// 路由挂载 (支持 /api/templates 与旧 /api/frames 别名)
app.get('/api/templates', handleGetTemplates);
app.get('/api/templates/:id', handleGetTemplate);
app.post('/api/templates', requireAdminAuth, handleCreateTemplate);
app.put('/api/templates/:id', requireAdminAuth, handleUpdateTemplate);
app.delete('/api/templates/:id', requireAdminAuth, handleDeleteTemplate);

app.get('/api/frames', handleGetTemplates);
app.get('/api/frames/:id', handleGetTemplate);
app.post('/api/frames', requireAdminAuth, handleCreateTemplate);
app.put('/api/frames/:id', requireAdminAuth, handleUpdateTemplate);
app.delete('/api/frames/:id', requireAdminAuth, handleDeleteTemplate);

// ============================================================================
// 5.0 3D 场景与台面模板库 (Scene 3D Templates)
// ============================================================================
app.get('/api/scene3d-templates', (_req: Request, res: Response) => {
  const db = loadDatabase();
  res.json(db.scene3dTemplates || []);
});

app.post('/api/scene3d-templates', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  const tpl: Scene3DTemplate = req.body;
  tpl.id = tpl.id || `scene3d-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  tpl.templateCode = tpl.templateCode || `3D-${String(Date.now()).slice(-4)}`;
  tpl.version = 1;
  tpl.createdAt = new Date().toISOString();
  tpl.updatedAt = new Date().toISOString();
  db.scene3dTemplates = db.scene3dTemplates || [];
  db.scene3dTemplates.unshift(tpl);
  saveDatabase(db);
  res.json(tpl);
});

app.put('/api/scene3d-templates/:id', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  db.scene3dTemplates = db.scene3dTemplates || [];
  const idx = db.scene3dTemplates.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: '3D 场景模板不存在', code: 'SCENE3D_NOT_FOUND' });
    return;
  }
  const existing = db.scene3dTemplates[idx];
  const updated: Scene3DTemplate = {
    ...existing,
    ...req.body,
    id: existing.id,
    version: (existing.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  };
  db.scene3dTemplates[idx] = updated;
  saveDatabase(db);
  res.json(updated);
});

app.delete('/api/scene3d-templates/:id', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  const usedBy = (db.cards || []).filter((c) => c.scene3dTemplateId === req.params.id);
  if (usedBy.length > 0) {
    res.status(400).json({
      error: `该 3D 模板正被 ${usedBy.length} 张卡片引用，无法直接删除`,
      code: 'SCENE3D_IN_USE',
      referencedCards: usedBy.map((c) => ({ id: c.id, code: c.cardCode, title: c.title })),
    });
    return;
  }
  db.scene3dTemplates = (db.scene3dTemplates || []).filter((s) => s.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// ============================================================================
// 5.0.1 固定资产投放目录一键扫描同步 (public/cards/<cardCode>/ + public/models/)
// ============================================================================
function findMatchingFile(dir: string, candidates: string[]): string | null {
  if (!fs.existsSync(dir)) return null;
  let files: string[] = [];
  try {
    files = fs.readdirSync(dir);
  } catch {
    return null;
  }
  const lowerMap = new Map(files.map((f) => [f.toLowerCase(), f]));
  for (const cand of candidates) {
    const found = lowerMap.get(cand.toLowerCase());
    if (found) return found;
  }
  return null;
}

app.post('/api/cards/sync-drop-assets', requireAdminAuth, (req: Request, res: Response): void => {
  const { cardCodes } = (req.body || {}) as { cardCodes?: string[] };
  const filterSet = Array.isArray(cardCodes) && cardCodes.length > 0
    ? new Set(cardCodes.map((c) => String(c).toLowerCase()))
    : null;

  const db = loadDatabase();
  const existingFolders = fs.existsSync(PUBLIC_CARDS_DIR)
    ? fs.readdirSync(PUBLIC_CARDS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory())
    : [];
  const folderMap = new Map(existingFolders.map((d) => [d.name.toLowerCase(), d.name]));
  const charModelsDir = path.resolve(PUBLIC_MODELS_DIR, 'characters');

  const results: {
    cardId: string;
    cardCode: string;
    title: string;
    folder: string;
    boundFields: string[];
    missingRequired: string[];
  }[] = [];

  let updatedCardCount = 0;

  for (const card of db.cards) {
    if (filterSet && !filterSet.has(card.cardCode.toLowerCase())) continue;

    const codeLower = card.cardCode.toLowerCase();
    const actualFolder = folderMap.get(codeLower) || codeLower;
    const cardDir = path.resolve(PUBLIC_CARDS_DIR, actualFolder);
    const boundFields: string[] = [];

    const bgFile = findMatchingFile(cardDir, ['background.png', 'background.jpg', 'background.webp', 'bg.png', 'bg.jpg']);
    const midFile = findMatchingFile(cardDir, ['midground.png', 'mid.png', 'accent.png']);
    const subjFile = findMatchingFile(cardDir, ['subject.png', 'character.png', 'fg.png']);
    const structFile = findMatchingFile(cardDir, ['structure.png', 'occluder.png']);
    const previewFile = findMatchingFile(cardDir, ['composite_preview.png', 'preview.png', 'thumb.png', 'thumbnail.png']);
    const sourceFile = findMatchingFile(cardDir, ['source.png', 'source.jpg', 'raw.png', `${codeLower}.png`]);
    const modelFile = findMatchingFile(cardDir, ['model.glb', 'figure.glb', `${codeLower}.glb`, 'model.gltf']);
    const dioramaFile = findMatchingFile(cardDir, ['diorama.glb', 'base.glb', 'desk.glb', '台面.glb']);

    const v = card.visual || ({} as any);
    let dirty = false;

    const setIfChanged = (key: string, nextVal: string, label: string) => {
      if ((v as any)[key] !== nextVal) {
        (v as any)[key] = nextVal;
        dirty = true;
        boundFields.push(label);
      }
    };

    if (bgFile) setIfChanged('backgroundAssetId', `/cards/${actualFolder}/${bgFile}`, `L0背景(${bgFile})`);
    if (midFile) {
      setIfChanged('midgroundAssetId', `/cards/${actualFolder}/${midFile}`, `L1中景(${midFile})`);
      if (!v.foregroundAccentAssetId) {
        v.foregroundAccentAssetId = `/cards/${actualFolder}/${midFile}`;
        dirty = true;
      }
    }
    if (subjFile) setIfChanged('subjectAssetId', `/cards/${actualFolder}/${subjFile}`, `L2主体(${subjFile})`);
    if (structFile) setIfChanged('foregroundOccluderAssetId', `/cards/${actualFolder}/${structFile}`, `结构线(${structFile})`);
    if (previewFile) {
      setIfChanged('compositePreviewAssetId', `/cards/${actualFolder}/${previewFile}`, `预览图(${previewFile})`);
      if (v.thumbnailAssetId !== `/cards/${actualFolder}/${previewFile}`) {
        v.thumbnailAssetId = `/cards/${actualFolder}/${previewFile}`;
        dirty = true;
      }
    } else if (bgFile && !v.thumbnailAssetId) {
      v.thumbnailAssetId = `/cards/${actualFolder}/${bgFile}`;
      dirty = true;
    }
    if (sourceFile) setIfChanged('sourceImageAssetId', `/cards/${actualFolder}/${sourceFile}`, `原图(${sourceFile})`);

    // 3D 模型优先匹配卡片专属目录，其次回退匹配公共角色基础模型 public/models/characters/<characterId>.glb
    if (modelFile) {
      setIfChanged('model3dUrl', `/cards/${actualFolder}/${modelFile}`, `3D模型(${modelFile})`);
    } else if (!v.model3dUrl) {
      const charId = card.productionSpec?.characterId || card.characterIds?.[0];
      if (charId) {
        const sharedCharGlb = findMatchingFile(charModelsDir, [`${charId}.glb`, `${charId}.gltf`]);
        if (sharedCharGlb) {
          setIfChanged('model3dUrl', `/models/characters/${sharedCharGlb}`, `角色复用模型(${sharedCharGlb})`);
        }
      }
    }

    if (dioramaFile) {
      setIfChanged('dioramaBaseUrl', `/cards/${actualFolder}/${dioramaFile}`, `专属3D台面(${dioramaFile})`);
    }

    // 计算该卡是否需要 3D 及缺失清单
    const tpl = (db.frames || []).find((f) => f.id === card.frameTemplateId);
    const needs3d =
      typeof card.requires3dOverride === 'boolean'
        ? card.requires3dOverride
        : typeof tpl?.requires3dModel === 'boolean'
        ? tpl.requires3dModel
        : (tpl?.rarityTier || card.visual?.renderConfig?.lifeSealMeta?.tier) === 'rare';

    const missingRequired: string[] = [];
    if (!v.backgroundAssetId) missingRequired.push(`public/cards/${codeLower}/background.png`);
    if (!v.subjectAssetId) missingRequired.push(`public/cards/${codeLower}/subject.png`);
    if (needs3d && !v.model3dUrl) missingRequired.push(`public/cards/${codeLower}/model.glb`);

    if (dirty) {
      card.visual = v;
      if (missingRequired.length === 0 && card.status === 'DRAFT') {
        card.status = 'READY_FOR_REVIEW';
      }
      card.updatedAt = new Date().toISOString();
      updatedCardCount++;
    }

    results.push({
      cardId: card.id,
      cardCode: card.cardCode,
      title: card.title,
      folder: `public/cards/${actualFolder}/`,
      boundFields,
      missingRequired,
    });
  }

  if (updatedCardCount > 0) {
    saveDatabase(db);
  }

  res.json({
    success: true,
    scannedCount: results.length,
    updatedCardCount,
    dropRoot: 'managment/public/cards/<cardCode>/',
    results,
  });
});

// ============================================================================
// 5.0.2 批量套用模板（卡片模板 / 卡包模板 / 3D 场景模板）
// ============================================================================
app.post('/api/cards/batch-apply-templates', requireAdminAuth, (req: Request, res: Response): void => {
  const { cardIds, frameTemplateId, packTemplateId, scene3dTemplateId } = req.body || {};
  if (!Array.isArray(cardIds) || cardIds.length === 0) {
    res.status(400).json({ error: '请选择至少一张卡片', code: 'EMPTY_CARD_IDS' });
    return;
  }
  const db = loadDatabase();
  const idSet = new Set(cardIds);
  const frameTpl = frameTemplateId ? (db.frames || []).find((f) => f.id === frameTemplateId) : null;
  const scene3dTpl = scene3dTemplateId
    ? (db.scene3dTemplates || []).find((s) => s.id === scene3dTemplateId)
    : null;

  let updatedCount = 0;
  for (const card of db.cards) {
    if (!idSet.has(card.id)) continue;
    if (frameTpl) {
      card.frameTemplateId = frameTpl.id;
      card.visual = {
        ...card.visual,
        frameAssetSnapshotId: frameTpl.id,
        renderConfig: {
          ...card.visual.renderConfig,
          rimColor: frameTpl.rimColor,
          tcgParameters: {
            ...card.visual.renderConfig.tcgParameters,
            ...(frameTpl.renderParameters || {}),
            rimColor: frameTpl.rimColor,
            opticalMask: frameTpl.opticalMask,
            structureLightMode: frameTpl.structureLightMode,
          },
          lifeSealMeta: {
            ...card.visual.renderConfig.lifeSealMeta,
            tier:
              frameTpl.rarityTier === 'common' ||
              frameTpl.rarityTier === 'advanced' ||
              frameTpl.rarityTier === 'rare'
                ? frameTpl.rarityTier
                : card.visual.renderConfig.lifeSealMeta.tier,
          },
        },
      };
    }
    if (packTemplateId !== undefined) {
      card.packTemplateId = packTemplateId || null;
      if (packTemplateId) {
        const targetPack = db.packs.find((p) => p.id === packTemplateId);
        if (targetPack && !targetPack.linkedCardIds.includes(card.id)) {
          targetPack.linkedCardIds.push(card.id);
        }
      }
    }
    if (scene3dTemplateId !== undefined) {
      card.scene3dTemplateId = scene3dTemplateId || null;
      if (scene3dTpl?.dioramaBaseUrl && !card.visual.dioramaBaseUrl) {
        card.visual.dioramaBaseUrl = scene3dTpl.dioramaBaseUrl;
      }
    }
    card.updatedAt = new Date().toISOString();
    updatedCount++;
  }

  saveDatabase(db);
  res.json({ success: true, updatedCount });
});

// ============================================================================
// 5.1 属性标签库 (Tag Library)
// ============================================================================
app.get('/api/tags', (_req: Request, res: Response) => {
  const db = loadDatabase();
  res.json(db.tags || []);
});

app.post('/api/tags', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  const newTag: TagLibraryItem = req.body;
  if (!newTag.label) {
    res.status(400).json({ error: '标签文本不能为空', code: 'INVALID_TAG' });
    return;
  }

  newTag.id = newTag.id || `tag-${Date.now()}`;
  newTag.defaultStars = newTag.defaultStars || 3;
  db.tags = db.tags || [];
  db.tags.push(newTag);
  saveDatabase(db);
  res.json(newTag);
});

app.delete('/api/tags/:id', requireAdminAuth, (req: Request, res: Response): void => {
  const db = loadDatabase();
  db.tags = (db.tags || []).filter((t) => t.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// ============================================================================
// 5.2 AI 热点制卡工坊 (Hot-Topic AIGC Card Synthesizer)
// ============================================================================
function buildLocalHotTopicDraft(params: {
  topic: string;
  moodHint?: string;
  weatherHint?: string;
  rarityHint?: string;
}) {
  const topic = params.topic.trim();
  const shortTitle = topic.length > 8 ? topic.slice(0, 8) : topic;
  const weather = params.weatherHint || 'any';
  const mood = params.moodHint || 'curious';
  const rarity = params.rarityHint || 'RARE';

  return {
    title: `${shortTitle} · 奇遇`,
    subtitle: `Hot Topic · ${topic.slice(0, 14)}`,
    description: `顺应今天关于「${topic}」的街头风向，去创造一个属于你的微小时刻。`,
    taskTitle: `围绕「${topic}」完成一次 15 分钟真实观察或小行动`,
    taskDescription: `放下手机信息流，走进真实生活场景，捕捉「${topic}」带给你的一个微小灵感或笑意，并拍照记下它。`,
    commentary: `热搜会过去，但你亲手触碰到的那个瞬间会一直发光。`,
    estimatedMinutes: 15,
    rarity,
    tags: ['热点联动', shortTitle, '真实观察'],
    contextMatch: {
      weatherSuitability: [weather],
      timeSlots: ['afternoon', 'evening'],
      moodTags: [mood, 'curious'],
      mbtiAffinity: ['INFP', 'ENFP', 'INTJ', 'ENTP'],
      locationType: ['outdoor', 'cafe'],
      hotTopicTag: topic,
      hotTopicSource: 'studio-synthesizer',
      imagePrompt: `Healing anime storybook illustration card art inspired by "${topic}", soft holographic iridescent lighting, dreamy pastel and twilight palette, crisp focal subject in center, no text, portrait 5:7 aspect ratio`,
    },
  };
}

app.post('/api/ai/generate-hottopic-card', requireAdminAuth, async (req: Request, res: Response): Promise<void> => {
  const { topic, moodHint, weatherHint, rarityHint, apiBaseUrl, apiKey, model } = req.body || {};
  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    res.status(400).json({ error: '请输入热点主题关键词', code: 'MISSING_TOPIC' });
    return;
  }

  const effectiveKey = (typeof apiKey === 'string' && apiKey.trim()) || process.env.OPENAI_API_KEY || '';
  const effectiveBase = ((typeof apiBaseUrl === 'string' && apiBaseUrl.trim()) || 'https://api.openai.com/v1').replace(/\/$/, '');

  if (!effectiveKey) {
    res.json({
      source: 'local-synthesizer',
      draft: buildLocalHotTopicDraft({ topic, moodHint, weatherHint, rarityHint }),
    });
    return;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const llmRes = await fetch(`${effectiveBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: (typeof model === 'string' && model.trim()) || 'gpt-4o-mini',
        temperature: 0.8,
        messages: [
          {
            role: 'system',
            content:
              '你是 LIFE PACK 生活抽卡策划师。根据用户输入的热点主题生成一张治愈又有趣的现实微行动卡片 JSON（仅返回纯 JSON，无 markdown 代码块）。字段必须包含：title (<=8字), subtitle, description, taskTitle, taskDescription, commentary, estimatedMinutes (5-30数字), rarity (NORMAL/RARE/SUPER_RARE/SECRET), tags (数组<=4个), contextMatch: { weatherSuitability: [], timeSlots: [], moodTags: [], mbtiAffinity: [], locationType: [], hotTopicTag, imagePrompt (英文生图提示词) }。',
          },
          {
            role: 'user',
            content: `热点主题: ${topic}; 推荐心情: ${moodHint || 'curious'}; 推荐天气: ${weatherHint || 'any'}; 目标稀有度: ${rarityHint || 'RARE'}`,
          },
        ],
      }),
    });
    clearTimeout(timer);

    if (!llmRes.ok) {
      throw new Error(`LLM API HTTP ${llmRes.status}`);
    }

    const llmJson: any = await llmRes.json();
    const rawContent: string = llmJson?.choices?.[0]?.message?.content || '';
    const cleaned = rawContent.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    res.json({
      source: 'llm',
      draft: parsed,
    });
  } catch (err: any) {
    // 外部 API 调用异常时回退本地合成器并附带 warning，不阻塞创作流程
    res.json({
      source: 'local-synthesizer',
      warning: err?.message || '外部 API 调用失败，已自动降级为本地结构化模板',
      draft: buildLocalHotTopicDraft({ topic, moodHint, weatherHint, rarityHint }),
    });
  }
});

// ============================================================================
// 6. 项目全量导出与恢复 (Backup & Restore)
// ============================================================================
app.get('/api/backup/export', (_req: Request, res: Response) => {
  const db = loadDatabase();
  const backup = {
    exportedAt: new Date().toISOString(),
    version: '1.0.0',
    data: db,
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="lifepack-backup-${Date.now()}.json"`);
  res.json(backup);
});

// 导入备份：支持完整 Schema 校验、版本与引用验证、写入前自动备份、失败原子回滚
app.post('/api/backup/import', requireAdminAuth, (req: Request, res: Response): void => {
  const rawData = req.body?.data || req.body;
  const validation = validateBackupDatabase(rawData);

  if (!validation.valid || !validation.normalizedData) {
    res.status(400).json({
      error: '备份数据校验失败，拒绝导入，当前数据库保持原样',
      code: 'BACKUP_VALIDATION_FAILED',
      details: validation.errors,
    });
    return;
  }

  // 写入前创建全量回滚快照
  const snapshotPath = createDatabaseSnapshot();
  try {
    saveDatabase(validation.normalizedData);
    res.json({
      success: true,
      message: '备份数据成功验证并恢复',
      stats: validation.stats,
    });
  } catch (err: any) {
    console.error('[Backup Import] 写入异常，执行自动回滚:', err);
    rollbackFromSnapshot(snapshotPath);
    res.status(500).json({
      error: `备份写入数据库失败，已自动回滚原数据库: ${err?.message || '未知错误'}`,
      code: 'IMPORT_ROLLBACK_EXECUTED',
    });
  }
});

// ============================================================================
// 7. 批量生图工坊 (Batch Gemini Generation & 2.5D Layer Pipeline)
// ============================================================================
app.get('/api/batch/ip-refs', (_req: Request, res: Response) => {
  const ipRefStatus = inspectIpRefs(DEFAULT_IP_REFS_DIR);
  res.json({
    ...ipRefStatus,
    apiKeyConfigured: hasConfiguredGeminiKey(),
    defaultImageModel: process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-2.1',
    defaultTextModel: process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite',
    defaultImageSize: process.env.DEFAULT_IMAGE_SIZE || '2K',
    defaultCandidates: Number(process.env.CANDIDATES_PER_CARD) || 2,
    defaultConcurrency: Number(process.env.BATCH_CONCURRENCY) || 2,
  });
});

app.get('/api/batch/jobs', (_req: Request, res: Response) => {
  const importFiles = fs.existsSync(DEFAULT_IMPORTS_DIR)
    ? fs
        .readdirSync(DEFAULT_IMPORTS_DIR)
        .filter((f) => f.toLowerCase().endsWith('.csv'))
        .sort()
    : [];
  res.json({
    jobs: listBatchJobs(DEFAULT_BATCH_JOBS_DIR),
    importFiles,
    importsDir: DEFAULT_IMPORTS_DIR,
  });
});

app.post(
  '/api/batch/parse-csv',
  requireAdminAuth,
  csvUpload.single('file'),
  (req: Request, res: Response): void => {
    try {
      let csvContent: string | Buffer | null = null;
      let sourceName = 'upload.csv';

      if (req.file?.buffer) {
        csvContent = req.file.buffer;
        sourceName = req.file.originalname || 'upload.csv';
      } else if (typeof req.body?.importFileName === 'string' && req.body.importFileName.trim()) {
        const safeName = path.basename(req.body.importFileName.trim());
        const targetPath = path.resolve(DEFAULT_IMPORTS_DIR, safeName);
        if (!fs.existsSync(targetPath)) {
          res.status(404).json({ error: `imports/ 目录中未找到文件: ${safeName}`, code: 'CSV_NOT_FOUND' });
          return;
        }
        csvContent = fs.readFileSync(targetPath);
        sourceName = safeName;
      } else if (typeof req.body?.csvText === 'string' && req.body.csvText.trim()) {
        csvContent = req.body.csvText;
        sourceName = req.body.fileName || 'pasted.csv';
      }

      if (!csvContent) {
        res.status(400).json({ error: '请上传 CSV 文件或选择 imports/ 中的 CSV 文件', code: 'MISSING_CSV' });
        return;
      }

      const created = createBatchJobFromCsv({
        csvContent,
        sourceName,
        ipRefsDir: DEFAULT_IP_REFS_DIR,
        jobsDir: DEFAULT_BATCH_JOBS_DIR,
      });

      res.json(created);
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'CSV 解析失败', code: 'CSV_PARSE_ERROR' });
    }
  }
);

app.put('/api/batch/rows/:jobId', requireAdminAuth, (req: Request, res: Response): void => {
  try {
    const state = updateBatchJobRows(String(req.params.jobId), req.body?.rows || [], {
      jobsDir: DEFAULT_BATCH_JOBS_DIR,
      ipRefsDir: DEFAULT_IP_REFS_DIR,
    });
    res.json(state);
  } catch (err: any) {
    res.status(400).json({ error: err?.message || '更新行数据失败', code: 'UPDATE_ROWS_FAILED' });
  }
});

app.post('/api/batch/expand-prompts', requireAdminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { jobId, rowIds } = req.body || {};
    if (!jobId) {
      res.status(400).json({ error: '缺少 jobId', code: 'MISSING_JOB_ID' });
      return;
    }
    const updated = await expandPromptsForJob(String(jobId), {
      rowIds,
      jobsDir: DEFAULT_BATCH_JOBS_DIR,
      ipRefsDir: DEFAULT_IP_REFS_DIR,
    });
    res.json(updated);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || '扩写提示词失败', code: 'EXPAND_PROMPTS_FAILED' });
  }
});

app.post('/api/batch/generate', requireAdminAuth, (req: Request, res: Response): void => {
  try {
    const {
      jobId,
      rowIds,
      forceRegenerate = false,
      candidatesPerCard = Number(process.env.CANDIDATES_PER_CARD) || 2,
      imageSize = process.env.DEFAULT_IMAGE_SIZE || '2K',
      concurrency = Number(process.env.BATCH_CONCURRENCY) || 2,
    } = req.body || {};

    if (!jobId) {
      res.status(400).json({ error: '缺少 jobId', code: 'MISSING_JOB_ID' });
      return;
    }

    if (!hasConfiguredGeminiKey()) {
      res.status(400).json({
        error: '尚未在 managment/.env 中配置有效的 GEMINI_API_KEY，无法调用 Gemini 生图接口',
        code: 'GEMINI_API_KEY_MISSING',
      });
      return;
    }

    // 验证任务存在后再后台异步开跑
    loadBatchJob(String(jobId), { jobsDir: DEFAULT_BATCH_JOBS_DIR, ipRefsDir: DEFAULT_IP_REFS_DIR });

    void runBatchGeneration(String(jobId), {
      rowIds,
      forceRegenerate: Boolean(forceRegenerate),
      candidatesPerCard: Math.max(1, Math.min(4, Number(candidatesPerCard) || 2)),
      imageSize: String(imageSize || '2K').toUpperCase(),
      concurrency: Math.max(1, Math.min(4, Number(concurrency) || 2)),
      jobsDir: DEFAULT_BATCH_JOBS_DIR,
      ipRefsDir: DEFAULT_IP_REFS_DIR,
    }).catch((err: any) => {
      console.error(`[Batch Generate Error] job=${jobId}:`, err);
    });

    res.json({ status: 'started', jobId: String(jobId) });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || '启动批量生图失败', code: 'BATCH_GENERATE_START_FAILED' });
  }
});

app.get('/api/batch/status/:jobId', (req: Request, res: Response): void => {
  try {
    const state = loadBatchJob(String(req.params.jobId), {
      jobsDir: DEFAULT_BATCH_JOBS_DIR,
      ipRefsDir: DEFAULT_IP_REFS_DIR,
    });
    res.json(state);
  } catch (err: any) {
    res.status(404).json({ error: err?.message || '任务不存在', code: 'BATCH_JOB_NOT_FOUND' });
  }
});

app.post('/api/batch/select-candidate', requireAdminAuth, (req: Request, res: Response): void => {
  try {
    const { jobId, cardCode, selectedCandidateUrl } = req.body || {};
    if (!jobId || !cardCode || !selectedCandidateUrl) {
      res.status(400).json({ error: '缺少 jobId、cardCode 或 selectedCandidateUrl', code: 'INVALID_PARAMS' });
      return;
    }
    const item = selectCandidateForCard(String(jobId), String(cardCode), String(selectedCandidateUrl), {
      jobsDir: DEFAULT_BATCH_JOBS_DIR,
    });
    res.json({ success: true, item });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || '选定候选图失败', code: 'SELECT_CANDIDATE_FAILED' });
  }
});

app.post('/api/batch/split-layers', requireAdminAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const { jobId, cardCode, selectedCandidateUrl, imageSize } = req.body || {};
    if (!jobId || !cardCode) {
      res.status(400).json({ error: '缺少 jobId 或 cardCode', code: 'INVALID_PARAMS' });
      return;
    }
    const result = await splitLayersForBatchCard({
      jobId: String(jobId),
      cardCode: String(cardCode),
      selectedCandidateUrl,
      imageSize,
      jobsDir: DEFAULT_BATCH_JOBS_DIR,
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || '2.5D 双层切片拆解失败', code: 'SPLIT_LAYERS_FAILED' });
  }
});

app.post('/api/batch/commit', requireAdminAuth, (req: Request, res: Response): void => {
  try {
    const { jobId, selectedItems, mode = 'overwrite' } = req.body || {};
    if (!jobId) {
      res.status(400).json({ error: '缺少 jobId', code: 'MISSING_JOB_ID' });
      return;
    }
    const result = commitBatchJobToDb({
      jobId: String(jobId),
      selectedItems,
      mode: mode === 'skip' ? 'skip' : 'overwrite',
      jobsDir: DEFAULT_BATCH_JOBS_DIR,
      uploadsDir: UPLOADS_DIR,
      dbOps: {
        loadDatabase,
        saveDatabase,
        createDatabaseSnapshot,
        rollbackFromSnapshot,
        inspectImageFile,
        defaultTcgParameters: DEFAULT_TCG_PARAMETERS,
      },
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || '写入卡片资产库失败', code: 'BATCH_COMMIT_FAILED' });
  }
});

// 全局异常捕捉，防止敏感堆栈与信息泄露
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Global Server Error]', err);
  const status = typeof err.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({
    error: err.message || '内部服务器错误',
    code: err.code || 'INTERNAL_SERVER_ERROR',
  });
});

export default app;
