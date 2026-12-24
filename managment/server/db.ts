import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AssetRecord,
  CardDefinition,
  CardTemplate,
  ContentCategory,
  ContentSeries,
  DigitalPackDefinition,
  FrameTemplate,
  IpCharacter,
  Scene3DTemplate,
  TagLibraryItem,
} from '../src/core/lifepackTypes';
import { DEFAULT_LIFE_SEAL_META, DEFAULT_TCG_PARAMETERS } from '../src/core/parameters';

// 确保目录路径基准固定，绝不受当前终端启动目录 (process.cwd()) 影响
const currentModuleDir =
  typeof __dirname !== 'undefined'
    ? __dirname
    : path.dirname(fileURLToPath(import.meta.url));

const DATA_DIR = process.env.LIFEPACK_DATA_DIR
  ? path.resolve(process.env.LIFEPACK_DATA_DIR)
  : path.resolve(currentModuleDir, '../data');

const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');
const DB_BACKUP_FILE = path.resolve(DATA_DIR, 'db.bak.json');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');

// 确保数据、上传和备份目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(BACKUPS_DIR)) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

export interface DatabaseSchema {
  cards: CardDefinition[];
  packs: DigitalPackDefinition[];
  frames: CardTemplate[];
  templates?: CardTemplate[];
  scene3dTemplates?: Scene3DTemplate[];
  assets: AssetRecord[];
  series: ContentSeries[];
  categories: ContentCategory[];
  characters: IpCharacter[];
  tags: TagLibraryItem[];
}

const DEFAULT_SERIES: ContentSeries[] = [
  { id: 'series-01-lanmei', code: 'SERIES 01', name: '蓝莓的冬夜日常', description: '由 1 号主 IP 蓝莓领衔的 6 张慢生活与夜行卡，集齐解锁 3D 蓝莓手办', color: '#3B5998' },
  { id: 'series-02-roam', code: 'SERIES 02', name: '城市慢游与风', description: '由云梦陪伴的 6 张街角散步与微光发现卡，集齐解锁 3D 云梦手办', color: '#8E6EB8' },
  { id: 'series-03-taste', code: 'SERIES 03', name: '巷口烟火与味蕾', description: '由蘑乐领衔的 6 张小食治愈与社交火花卡，集齐解锁 3D 蘑乐手办', color: '#C67A32' },
  { id: 'series-04-seasonal', code: 'SEASONAL', name: '时节限定 · 霜降与星夜', description: '由水滴守护的 6 张节气时节限定冷箔卡，集齐解锁 3D 水滴手办', color: '#4E82C4' },
];

const DEFAULT_CATEGORIES: ContentCategory[] = [
  { id: 'category-food', code: 'food', name: '食物', icon: 'food', color: '#f97316' },
  { id: 'category-travel', code: 'travel', name: '出行', icon: 'travel', color: '#38bdf8' },
  { id: 'category-social', code: 'social', name: '社交', icon: 'social', color: '#a855f7' },
  { id: 'category-night', code: 'night', name: '夜间', icon: 'night', color: '#818cf8' },
  { id: 'category-self', code: 'self', name: '自我', icon: 'self', color: '#34d399' },
  { id: 'category-emotion', code: 'emotion', name: '情绪', icon: 'emotion', color: '#f43f5e' },
];

const DEFAULT_CHARACTERS: IpCharacter[] = [
  { id: 'lanmei', name: '蓝莓 (主 IP)', description: '冷脸嘴硬心软的边界感品鉴师 · SERIES 01 领衔' },
  { id: 'yunmeng', name: '云梦', description: '把心事寄给月亮的温柔夜航员 · SERIES 02 伙伴' },
  { id: 'molo', name: '蘑乐', description: '把普通日子吃成节日的松弛行动派 · SERIES 03 伙伴' },
  { id: 'shuidi', name: '水滴', description: '安静保存雨声与微光的时节收藏家 · SEASONAL 伙伴' },
];

export const DEFAULT_SCENE3D_TEMPLATES: Scene3DTemplate[] = [
  {
    id: 'scene3d-desk',
    templateCode: '3D-DESK-001',
    name: '冬夜书桌微缩台面 (台面.glb)',
    description: '基于实模台面.glb的盲盒微缩展台，适合 L3 稀有级 3D 手办角色站位展示',
    dioramaPreset: 'custom_glb',
    dioramaBaseUrl: '/models/diorama-desk.glb',
    defaultModelUrl: '/models/blueberry.glb',
    backdropPreset: 'card_atmosphere',
    lighting: {
      keyIntensity: 1.65,
      rimIntensity: 2.6,
      rimColor: '#93c5fd',
      fillIntensity: 0.68,
      envIntensity: 0.72,
      matteRoughness: 0.68,
      autoGround: true,
      yOffset: 0,
      autoRotate: true,
      idleFloat: false,
    },
    status: 'READY',
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'scene3d-acrylic',
    templateCode: '3D-ACRYLIC-002',
    name: '磨砂亚克力星珠展台',
    description: '高透亚克力圆台 + 霓虹导光环 + 环绕漂浮果冻星珠，适合科技与梦幻系角色',
    dioramaPreset: 'acrylic_holo',
    dioramaBaseUrl: null,
    defaultModelUrl: '/models/blueberry.glb',
    backdropPreset: 'vortex_blue',
    lighting: {
      keyIntensity: 1.55,
      rimIntensity: 2.8,
      rimColor: '#7ce8ff',
      fillIntensity: 0.72,
      envIntensity: 0.85,
      matteRoughness: 0.62,
      autoGround: true,
      yOffset: 0,
      autoRotate: true,
      idleFloat: false,
    },
    status: 'READY',
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'scene3d-voxel',
    templateCode: '3D-VOXEL-003',
    name: '体素石阶遗迹展台',
    description: '体素化微缩石阶与断墙环抱构图，逐块弹起入场，适合奇遇探索系手办',
    dioramaPreset: 'voxel_ruins',
    dioramaBaseUrl: null,
    defaultModelUrl: '/models/blueberry.glb',
    backdropPreset: 'nebula_violet',
    lighting: {
      keyIntensity: 1.7,
      rimIntensity: 2.4,
      rimColor: '#c084fc',
      fillIntensity: 0.64,
      envIntensity: 0.7,
      matteRoughness: 0.7,
      autoGround: true,
      yOffset: 0,
      autoRotate: true,
      idleFloat: false,
    },
    status: 'READY',
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const DEFAULT_TAG_LIBRARY: TagLibraryItem[] = [
  { id: 'tag-door', label: '出门', icon: 'door', defaultStars: 4 },
  { id: 'tag-social', label: '社交', icon: 'social', defaultStars: 2 },
  { id: 'tag-absurd', label: '荒谬', icon: 'absurd', defaultStars: 5 },
  { id: 'tag-food', label: '食物', icon: 'food', defaultStars: 3 },
  { id: 'tag-travel', label: '出行', icon: 'travel', defaultStars: 3 },
  { id: 'tag-night', label: '夜间', icon: 'night', defaultStars: 4 },
  { id: 'tag-self', label: '自我', icon: 'self', defaultStars: 3 },
  { id: 'tag-emotion', label: '情绪', icon: 'emotion', defaultStars: 4 },
  { id: 'tag-sparkle', label: '奇遇', icon: 'sparkle', defaultStars: 5 },
];

const DEFAULT_FRAMES: CardTemplate[] = [
  {
    id: 'frame-pearl-blue',
    templateCode: 'TPL-RARE',
    frameCode: 'FRAME-001',
    name: '稀有·冰川珍珠蓝 (图1标志款)',
    description: '图 1 标志性双层内嵌流光边框，带有冰川珍珠蓝与全息虹彩光束',
    rarityTier: 'rare',
    rarityBadge: '稀有',
    outerBorder: {
      mode: 'COLOR',
      color: 'rgba(103, 232, 249, 0.95)',
      thickness: 10,
      radius: 48,
      offset: 22,
      glowStrength: 18,
    },
    innerBorder: {
      mode: 'COLOR',
      color: 'rgba(255, 255, 255, 0.78)',
      thickness: 2.5,
      radius: 42,
      offset: 10,
      glowStrength: 4,
    },
    frameMode: 'PROGRAMMATIC',
    frameAssetId: null,
    borderCustomColor: '#67e8f9',
    borderSecondaryColor: '#818cf8',
    rimColor: 'pearl-blue',
    opticalMask: 'holo-rainbow',
    structureLightMode: 'holo-rainbow',
    renderParameters: {
      ...DEFAULT_TCG_PARAMETERS,
      rimColor: 'pearl-blue',
      structureLightMode: 'holo-rainbow',
      opticalMask: 'holo-rainbow',
    },
    canvasWidth: 1200,
    canvasHeight: 1600,
    aspectRatio: '3:4',
    safeArea: { x: 0.08, y: 0.08, width: 0.84, height: 0.84 },
    previewAssetId: null,
    version: 1,
    status: 'READY',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'frame-gold',
    templateCode: 'TPL-ADVANCED',
    frameCode: 'FRAME-002',
    name: '高级·皇家香槟金',
    description: '奢华细腻的流金色泽，搭配暖金丁达尔圣光光束',
    rarityTier: 'advanced',
    rarityBadge: '高级',
    outerBorder: {
      mode: 'COLOR',
      color: 'rgba(251, 191, 36, 0.95)',
      thickness: 11,
      radius: 48,
      offset: 22,
      glowStrength: 20,
    },
    innerBorder: {
      mode: 'COLOR',
      color: 'rgba(254, 240, 138, 0.82)',
      thickness: 2.5,
      radius: 42,
      offset: 10,
      glowStrength: 6,
    },
    frameMode: 'PROGRAMMATIC',
    frameAssetId: null,
    borderCustomColor: '#fbbf24',
    borderSecondaryColor: '#f59e0b',
    rimColor: 'gold',
    opticalMask: 'holo-rainbow',
    structureLightMode: 'tyndall-gold',
    renderParameters: {
      ...DEFAULT_TCG_PARAMETERS,
      rimColor: 'gold',
      structureLightMode: 'tyndall-gold',
      opticalMask: 'holo-rainbow',
    },
    canvasWidth: 1200,
    canvasHeight: 1600,
    aspectRatio: '3:4',
    safeArea: { x: 0.08, y: 0.08, width: 0.84, height: 0.84 },
    previewAssetId: null,
    version: 1,
    status: 'READY',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'frame-silver',
    templateCode: 'TPL-COMMON',
    frameCode: 'FRAME-003',
    name: '普通·冷调钛金灰',
    description: '低调克制的纯粹金属冷光质感，搭配微弱阳光光效',
    rarityTier: 'common',
    rarityBadge: '普通',
    outerBorder: {
      mode: 'COLOR',
      color: 'rgba(203, 213, 225, 0.90)',
      thickness: 9,
      radius: 48,
      offset: 22,
      glowStrength: 12,
    },
    innerBorder: {
      mode: 'COLOR',
      color: 'rgba(248, 250, 252, 0.75)',
      thickness: 2.0,
      radius: 42,
      offset: 10,
      glowStrength: 0,
    },
    frameMode: 'PROGRAMMATIC',
    frameAssetId: null,
    borderCustomColor: '#94a3b8',
    borderSecondaryColor: '#cbd5e1',
    rimColor: 'silver',
    opticalMask: 'holo-rainbow',
    structureLightMode: 'subtle-sun',
    renderParameters: {
      ...DEFAULT_TCG_PARAMETERS,
      rimColor: 'silver',
      structureLightMode: 'subtle-sun',
      opticalMask: 'holo-rainbow',
    },
    canvasWidth: 1200,
    canvasHeight: 1600,
    aspectRatio: '3:4',
    safeArea: { x: 0.08, y: 0.08, width: 0.84, height: 0.84 },
    previewAssetId: null,
    version: 1,
    status: 'READY',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'frame-split-depth',
    templateCode: 'TPL-SPLIT',
    frameCode: 'FRAME-004',
    name: '前后分层探出立体框',
    description: '支持主体从卡框前沿穿透而出，具有真实前后深度层叠关系',
    rarityTier: 'rare',
    rarityBadge: '立体穿透',
    frameMode: 'SPLIT_BACK_FRONT',
    frameAssetId: null,
    borderCustomColor: '#a855f7',
    borderSecondaryColor: '#6366f1',
    rimColor: 'purple',
    opticalMask: 'holo-rainbow',
    structureLightMode: 'holo-rainbow',
    renderParameters: {
      ...DEFAULT_TCG_PARAMETERS,
      depth: 1.8,
      rimColor: 'purple',
    },
    canvasWidth: 1200,
    canvasHeight: 1600,
    aspectRatio: '3:4',
    safeArea: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
    previewAssetId: null,
    version: 1,
    status: 'READY',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const DEFAULT_SAMPLE_CARD: CardDefinition = {
  schemaVersion: '1.0.0',
  id: 'card-sample-027',
  cardCode: 'LP-0027',
  internalName: '便利店未知风味奇遇',
  title: '今日奇遇 #027',
  subtitle: '去楼下便利店，买一瓶你没喝过的饮料',
  description: '跳出日常惯性，给味蕾一次没有预设的冒险。不准研究配料表。',
  locale: 'zh-CN',
  seriesId: 'series-life-moments',
  primaryCategoryId: 'category-food',
  tags: ['出门', '社交', '荒谬 4', '新奇尝试'],
  characterIds: ['char-paku'],
  frameTemplateId: 'frame-pearl-blue',
  status: 'DRAFT',
  version: 1,
  task: {
    title: '去楼下便利店，买一瓶你没喝过的饮料。',
    description: '挑选时只看包装第一感觉，不看热量与成分，直接走向收银台。',
    steps: [
      '走进最近的便利店冷柜前',
      '闭上眼倒数三秒，抓起视线第一眼看到的陌生饮品',
      '一口气喝掉第一口并给它起一个专属味道名字',
    ],
    completionCriteria: '买下并喝掉至少一口即可完成。',
    estimatedMinutes: 15,
    difficulty: 'LIGHT',
    locationType: 'OUTDOOR',
    budgetLevel: 'LOW',
    socialIntensity: 'LIGHT',
    safetyNotes: '如遇严重过敏原请根据常识安全处置。',
    completionTitle: '今日味蕾冒险达成！',
    completionMessage: '恭喜你打破了一次生活常规！新味道会成为今天独一无二的注脚。',
    blessingTexts: ['愿每一次意料之外，都能带给你意料之喜。'],
    recordPrompt: '这瓶饮料喝起来像什么？（选填）',
    recordOptions: ['TEXT', 'IMAGE'],
    recordRequired: false,
    allowCollectWithoutRecord: true,
    defaultRecordVisibility: 'PRIVATE',
    requiresPurchase: true,
    requiresStrangerInteraction: false,
  },
  visual: {
    canvasWidth: 1200,
    canvasHeight: 1600,
    aspectRatio: '3:4',
    sourceImageAssetId: null,
    backgroundAssetId: null,
    subjectAssetId: null,
    foregroundOccluderAssetId: null,
    foregroundAccentAssetId: null,
    frameAssetSnapshotId: 'frame-pearl-blue',
    stylePresetId: 'style-holo-collectible',
    compositePreviewAssetId: null,
    thumbnailAssetId: null,
    cardBackTemplateId: null,
    renderConfig: {
      tcgParameters: DEFAULT_TCG_PARAMETERS,
      lifeSealMeta: DEFAULT_LIFE_SEAL_META,
      rimColor: 'pearl-blue',
    },
  },
  albumLabel: '生活奇遇册',
  notes: '官方预置 LIFE PACK 示范卡片',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const DEFAULT_SAMPLE_PACK: DigitalPackDefinition = {
  schemaVersion: '1.0.0',
  id: 'pack-sample-001',
  packCode: 'LPP-0001',
  internalName: 'LIFE PACK 森林小奇遇数字卡包',
  title: 'LIFE PACK',
  subtitle: '森林小奇遇 (Forest Adventure)',
  description: '以自然观察、日常慢下来与微小冒险为主题的精美数字卡包视觉资产。',
  locale: 'zh-CN',
  packType: 'DIGITAL_PACK',
  seriesId: 'series-forest',
  tags: ['自然', '观察', '治愈', '奇遇'],
  stylePresetId: 'style-forest-gold',
  canvasWidth: 1200,
  canvasHeight: 1600,
  aspectRatio: '3:4',
  linkedCardIds: ['card-sample-027'],
  packBaseAssetId: '/packs/pack_sealed_norm.png',
  packFrontArtworkAssetId: null,
  packLogoAssetId: null,
  packSealAssetId: null,
  packAccentAssetIds: [],
  packBackArtworkAssetId: null,
  packOpenedAssetId: '/packs/pack_opened_norm.png',
  frontCompositeAssetId: null,
  backCompositeAssetId: null,
  openedPreviewAssetId: null,
  thumbnailAssetId: null,
  status: 'DRAFT',
  version: 1,
  notes: '官方示例数字卡包资产，包含正反面与包装组合。',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function getInitialDb(): DatabaseSchema {
  return {
    cards: [DEFAULT_SAMPLE_CARD],
    packs: [DEFAULT_SAMPLE_PACK],
    frames: DEFAULT_FRAMES,
    scene3dTemplates: DEFAULT_SCENE3D_TEMPLATES,
    assets: [],
    series: DEFAULT_SERIES,
    categories: DEFAULT_CATEGORIES,
    characters: DEFAULT_CHARACTERS,
    tags: DEFAULT_TAG_LIBRARY,
  };
}

let dbCache: DatabaseSchema | null = null;

export function loadDatabase(): DatabaseSchema {
  if (dbCache) return dbCache;

  if (fs.existsSync(DB_FILE)) {
    try {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      dbCache = JSON.parse(content);
      
      // 平滑升级字段
      if (!dbCache!.tags || dbCache!.tags.length === 0) {
        dbCache!.tags = [...DEFAULT_TAG_LIBRARY];
      }
      if (!dbCache!.scene3dTemplates || dbCache!.scene3dTemplates.length === 0) {
        dbCache!.scene3dTemplates = [...DEFAULT_SCENE3D_TEMPLATES];
      }
      // 确保四位核心潮玩 IP 角色已注册
      const existingCharIds = new Set((dbCache!.characters || []).map((c) => c.id));
      for (const ch of DEFAULT_CHARACTERS) {
        if (!existingCharIds.has(ch.id)) {
          dbCache!.characters = dbCache!.characters || [];
          dbCache!.characters.unshift(ch);
        }
      }

      // 平滑补齐模板的光学、边框色盘与等级 3D 规则字段
      if (dbCache!.frames && Array.isArray(dbCache!.frames)) {
        const defaultPackId = dbCache!.packs?.[0]?.id || 'pack-sample-001';
        const defaultScene3dId = dbCache!.scene3dTemplates?.[0]?.id || 'scene3d-desk';
        dbCache!.frames = dbCache!.frames.map((f: any) => {
          const matchDefault = DEFAULT_FRAMES.find((df) => df.id === f.id);
          const tier = f.rarityTier || matchDefault?.rarityTier || 'common';
          const defaultNeeds3d =
            tier === 'rare' || tier === 'epic' || tier === 'legendary' || tier === 'secret';
          return {
            ...matchDefault,
            ...f,
            templateCode: f.templateCode || f.frameCode || matchDefault?.templateCode || 'TPL-CUSTOM',
            rarityTier: tier,
            rarityBadge: f.rarityBadge || matchDefault?.rarityBadge || '模组',
            requires3dModel:
              typeof f.requires3dModel === 'boolean' ? f.requires3dModel : defaultNeeds3d,
            defaultPackTemplateId: f.defaultPackTemplateId ?? defaultPackId,
            defaultScene3dTemplateId:
              f.defaultScene3dTemplateId ?? (defaultNeeds3d ? defaultScene3dId : null),
            frameMode: f.frameMode || (f.frameAssetId ? 'OVERLAY_FRONT' : 'PROGRAMMATIC'),
            borderCustomColor: f.borderCustomColor || matchDefault?.borderCustomColor || '#67e8f9',
            borderSecondaryColor: f.borderSecondaryColor || matchDefault?.borderSecondaryColor || '#818cf8',
            rimColor: f.rimColor || matchDefault?.rimColor || 'pearl-blue',
            opticalMask: f.opticalMask || matchDefault?.opticalMask || 'holo-rainbow',
            structureLightMode: f.structureLightMode || matchDefault?.structureLightMode || 'holo-rainbow',
            renderParameters: f.renderParameters || matchDefault?.renderParameters || DEFAULT_TCG_PARAMETERS,
          };
        });
      }

      return dbCache!;
    } catch (err) {
      console.error('加载 db.json 失败，使用初始数据:', err);
    }
  }

  dbCache = getInitialDb();
  saveDatabase(dbCache);
  return dbCache;
}

/**
 * 安全的原子化数据库写入
 * 1. 先写入带进程 PID 和时间戳的临时文件
 * 2. 备份当前已有数据至 db.bak.json
 * 3. 使用 renameSync 完成原子替换，防止断电或进程中断造成数据损毁
 */
export function saveDatabase(data: DatabaseSchema): void {
  dbCache = data;
  const tmpFile = `${DB_FILE}.tmp.${process.pid}.${Date.now()}`;
  try {
    const serialized = JSON.stringify(data, null, 2);
    fs.writeFileSync(tmpFile, serialized, 'utf-8');

    // 如果原数据库存在，更新快速恢复备份
    if (fs.existsSync(DB_FILE)) {
      try {
        fs.copyFileSync(DB_FILE, DB_BACKUP_FILE);
      } catch (backupErr) {
        console.warn('[DB] 更新本地快照失败 (非致命):', backupErr);
      }
    }

    // 原子重命名替换
    try {
      fs.renameSync(tmpFile, DB_FILE);
    } catch (renameErr) {
      // 针对 Windows 平台下文件锁定的兼容重试与降级
      fs.copyFileSync(tmpFile, DB_FILE);
      try {
        fs.unlinkSync(tmpFile);
      } catch {}
    }
  } catch (err) {
    console.error('原子保存 db.json 失败:', err);
    if (fs.existsSync(tmpFile)) {
      try {
        fs.unlinkSync(tmpFile);
      } catch {}
    }
    throw err;
  }
}

/**
 * 创建全量独立快照文件，用于高风险操作（如导入覆盖）前的安全回滚
 */
export function createDatabaseSnapshot(): string {
  const snapshotPath = path.resolve(BACKUPS_DIR, `snapshot-${Date.now()}-${process.pid}.json`);
  const currentDb = loadDatabase();
  fs.writeFileSync(snapshotPath, JSON.stringify(currentDb, null, 2), 'utf-8');
  return snapshotPath;
}

/**
 * 从快照安全回滚数据库
 */
export function rollbackFromSnapshot(snapshotPath: string): boolean {
  try {
    if (fs.existsSync(snapshotPath)) {
      const content = fs.readFileSync(snapshotPath, 'utf-8');
      const data = JSON.parse(content);
      saveDatabase(data);
      console.log(`[DB] 成功从快照回滚数据库: ${snapshotPath}`);
      return true;
    }
  } catch (err) {
    console.error(`[DB] 从快照回滚失败:`, err);
  }
  return false;
}

export interface AssetReferenceItem {
  resourceType: 'card' | 'pack' | 'template';
  id: string;
  code: string;
  title: string;
  field: string;
}

/**
 * 全量集中检查某个素材是否被卡片、卡包或模板所引用
 */
export function findAssetReferences(db: DatabaseSchema, assetId: string): AssetReferenceItem[] {
  const matches: AssetReferenceItem[] = [];

  // 1. 卡片引用检查
  for (const c of db.cards || []) {
    const v = c.visual || ({} as any);
    if (v.backgroundAssetId === assetId) {
      matches.push({ resourceType: 'card', id: c.id, code: c.cardCode, title: c.title, field: '背景素材 (backgroundAssetId)' });
    }
    if (v.subjectAssetId === assetId) {
      matches.push({ resourceType: 'card', id: c.id, code: c.cardCode, title: c.title, field: '主体立绘 (subjectAssetId)' });
    }
    if (v.foregroundOccluderAssetId === assetId) {
      matches.push({ resourceType: 'card', id: c.id, code: c.cardCode, title: c.title, field: '前景遮罩 (foregroundOccluderAssetId)' });
    }
    if (v.foregroundAccentAssetId === assetId) {
      matches.push({ resourceType: 'card', id: c.id, code: c.cardCode, title: c.title, field: '前景装饰 (foregroundAccentAssetId)' });
    }
    if (v.compositePreviewAssetId === assetId) {
      matches.push({ resourceType: 'card', id: c.id, code: c.cardCode, title: c.title, field: '合成预览图 (compositePreviewAssetId)' });
    }
    if (v.backLiningAssetId === assetId) {
      matches.push({ resourceType: 'card', id: c.id, code: c.cardCode, title: c.title, field: '卡背衬底 (backLiningAssetId)' });
    }
  }

  // 2. 卡包引用检查
  for (const p of db.packs || []) {
    if (p.packBaseAssetId === assetId) {
      matches.push({ resourceType: 'pack', id: p.id, code: p.packCode, title: p.title, field: '卡包包装底图 (packBaseAssetId)' });
    }
    if (p.packFrontArtworkAssetId === assetId) {
      matches.push({ resourceType: 'pack', id: p.id, code: p.packCode, title: p.title, field: '卡包封面原画 (packFrontArtworkAssetId)' });
    }
    if (p.packLogoAssetId === assetId) {
      matches.push({ resourceType: 'pack', id: p.id, code: p.packCode, title: p.title, field: '卡包LOGO徽标 (packLogoAssetId)' });
    }
    if (p.frontCompositeAssetId === assetId) {
      matches.push({ resourceType: 'pack', id: p.id, code: p.packCode, title: p.title, field: '卡包正面合成效果 (frontCompositeAssetId)' });
    }
  }

  // 3. 模板引用检查
  for (const t of db.frames || []) {
    if (t.frameAssetId === assetId) {
      matches.push({ resourceType: 'template', id: t.id, code: t.templateCode || t.frameCode || '', title: t.name, field: '边框贴图 (frameAssetId)' });
    }
  }

  return matches;
}

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  normalizedData?: DatabaseSchema;
  stats?: {
    cards: number;
    packs: number;
    frames: number;
    assets: number;
  };
}

/**
 * 完整校验导入备份数据的 Schema、必需字段和引用完整性
 */
export function validateBackupDatabase(raw: any): BackupValidationResult {
  const errors: string[] = [];

  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['备份数据必须为 JSON 对象'] };
  }

  // 允许直接传入全量 database 结构，也兼容被包装在 { exportedAt, version, data } 下的结构
  const data = raw.data && typeof raw.data === 'object' && Array.isArray(raw.data.cards) ? raw.data : raw;

  if (!Array.isArray(data.cards)) {
    errors.push('缺少必需的数据集合: cards 必须为数组');
  }
  if (!Array.isArray(data.packs)) {
    errors.push('缺少必需的数据集合: packs 必须为数组');
  }
  if (!Array.isArray(data.frames)) {
    errors.push('缺少必需的数据集合: frames 必须为数组');
  }
  if (!Array.isArray(data.assets)) {
    errors.push('缺少必需的数据集合: assets 必须为数组');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // 校验卡片数据完整性与编号唯一性
  const seenCardCodes = new Set<string>();
  for (let i = 0; i < data.cards.length; i++) {
    const c = data.cards[i];
    if (!c || typeof c !== 'object') {
      errors.push(`cards[${i}] 不是合法的对象结构`);
      continue;
    }
    if (!c.id || typeof c.id !== 'string') {
      errors.push(`cards[${i}] 缺少必需的唯一 id`);
    }
    if (!c.cardCode || typeof c.cardCode !== 'string') {
      errors.push(`cards[${i}] 缺少必需的业务编号 cardCode`);
    } else {
      const lower = c.cardCode.toLowerCase();
      if (seenCardCodes.has(lower)) {
        errors.push(`cards[${i}] 存在重复的业务编号: ${c.cardCode}`);
      }
      seenCardCodes.add(lower);
    }
    if (!c.title || typeof c.title !== 'string') {
      errors.push(`cards[${i}] 缺少卡片标题 title`);
    }
  }

  // 校验卡包数据完整性
  for (let i = 0; i < data.packs.length; i++) {
    const p = data.packs[i];
    if (!p || typeof p !== 'object' || !p.id || !p.packCode || !p.title) {
      errors.push(`packs[${i}] 缺少必需的 id、packCode 或 title 字段`);
    }
  }

  // 校验模板数据完整性
  for (let i = 0; i < data.frames.length; i++) {
    const f = data.frames[i];
    if (!f || typeof f !== 'object' || !f.id || !f.name) {
      errors.push(`frames[${i}] 缺少必需的 id 或 name 字段`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors: errors.slice(0, 15) }; // 最多返回前 15 条主要错误
  }

  // 规范化与默认兜底补全
  const normalized: DatabaseSchema = {
    cards: data.cards,
    packs: data.packs,
    frames: data.frames,
    templates: data.frames,
    assets: data.assets,
    series: Array.isArray(data.series) ? data.series : [...DEFAULT_SERIES],
    categories: Array.isArray(data.categories) ? data.categories : [...DEFAULT_CATEGORIES],
    characters: Array.isArray(data.characters) ? data.characters : [...DEFAULT_CHARACTERS],
    tags: Array.isArray(data.tags) && data.tags.length > 0 ? data.tags : [...DEFAULT_TAG_LIBRARY],
  };

  return {
    valid: true,
    errors: [],
    normalizedData: normalized,
    stats: {
      cards: normalized.cards.length,
      packs: normalized.packs.length,
      frames: normalized.frames.length,
      assets: normalized.assets.length,
    },
  };
}

export { DATA_DIR, UPLOADS_DIR, DB_FILE, BACKUPS_DIR };
