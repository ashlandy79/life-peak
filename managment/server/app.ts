import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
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
import type {
  AssetRecord,
  AssetType,
  CardDefinition,
  CardTemplate,
  DigitalPackDefinition,
  FrameTemplate,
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

// 静态提供上传的图片资源
app.use('/uploads', express.static(UPLOADS_DIR));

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

  res.json(list);
});

app.get('/api/cards/:id', (req: Request, res: Response): void => {
  const db = loadDatabase();
  const card = db.cards.find((c) => c.id === req.params.id);
  if (!card) {
    res.status(404).json({ error: '卡片不存在', code: 'CARD_NOT_FOUND' });
    return;
  }
  res.json(card);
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
  const referencedPacks = db.packs.filter((p) => p.cardPool?.includes(req.params.id));
  if (referencedPacks.length > 0) {
    res.status(400).json({
      error: '该卡片属于以下卡包的卡池，请先从卡包卡池中移除',
      code: 'CARD_IN_PACK',
      referencedPacks: referencedPacks.map((p) => ({ id: p.id, code: p.packCode, title: p.title })),
    });
    return;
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
