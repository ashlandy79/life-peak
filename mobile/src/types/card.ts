/**
 * LIFE PACK V2.1 核心卡牌与系列领域模型
 * 战略基准：
 * 1. 移除所有等级/稀有度阶梯（无 R/SR/SSR/UR、无 common/advanced/rare）；
 * 2. 仅分为「日常卡 (daily，按 6 大事件类型区分物理材质卡面)」与「时节限定卡 (seasonal)」；
 * 3. 全卡标配 2.5D 分层视差；3D 模型升格为「集齐 6 张小系列后的毕业奖励」；
 * 4. 严格对齐 V2.0 §4.4 生命周期：SEALED -> ACTIVE -> UNLOCKED_MEMORY -> COLLECTED（及无惩罚 SKIPPED）。
 */

export type UserCardStatus =
  | 'SEALED'          // 已抽取，等待用户决定（接受 / 搁置 / 跳过）
  | 'ACTIVE'          // 用户接受任务，体验生活中
  | 'UNLOCKED_MEMORY' // 已完成体验，进入可选记忆铸卡阶段
  | 'COLLECTED'       // 已正式收进卡册
  | 'SKIPPED';        // 用户无惩罚跳过今日事件（消耗今日机会，明日再抽）

export function normalizeUserCardStatus(raw?: string): UserCardStatus {
  if (raw === 'COMPLETED' || raw === 'UNLOCKED_MEMORY') return 'UNLOCKED_MEMORY';
  if (raw === 'ACTIVE') return 'ACTIVE';
  if (raw === 'COLLECTED') return 'COLLECTED';
  if (raw === 'SKIPPED') return 'SKIPPED';
  return 'SEALED';
}

export type CardEditionType = 'daily' | 'seasonal';

export type EventCategoryId =
  | 'food'    // 饮食与味蕾
  | 'travel'  // 城市与出行
  | 'night'   // 夜行与独处
  | 'emotion' // 情绪与治愈
  | 'self'    // 自我与松弛
  | 'social'; // 社交与火花

export type SeasonalThemeId =
  | 'winter_snow'
  | 'summer_firefly'
  | 'spring_petal'
  | 'autumn_amber'
  | 'solstice_star';

export type IpCharacterId = 'lanmei' | 'molo' | 'yunmeng' | 'shuidi' | 'none';

export type EditorialStatus = 'draft' | 'review' | 'approved' | 'deprecated';
export type BudgetLevel = 'free' | 'low' | 'optional';
export type IndoorOutdoorType = 'indoor' | 'outdoor' | 'either';
export type SocialIntensityType = 'solo' | 'light' | 'social';
export type EnergyLevelType = 'low' | 'medium' | 'high';

export interface EventMaterialStyle {
  category: EventCategoryId;
  label: string;
  enLabel: string;
  materialName: string;
  frameBgLight: string;
  frameBgDark: string;
  bevelPrimary: string;
  bevelSecondary: string;
  accentHex: string;
  slitGlowHex: string;
}

export const EVENT_MATERIAL_STYLES: Record<EventCategoryId, EventMaterialStyle> = {
  food: {
    category: 'food',
    label: '饮食',
    enLabel: 'TASTE',
    materialName: '暖陶压纹纸 · 琥珀细箔',
    frameBgLight: '#F7F1E7',
    frameBgDark: '#1F1A16',
    bevelPrimary: '#D9A05B',
    bevelSecondary: '#F3D7AD',
    accentHex: '#C67A32',
    slitGlowHex: '#F6C27D',
  },
  travel: {
    category: 'travel',
    label: '出行',
    enLabel: 'ROAM',
    materialName: '雾面拉丝钛银 · 航标刻线',
    frameBgLight: '#EEF2F5',
    frameBgDark: '#151B22',
    bevelPrimary: '#94A3B8',
    bevelSecondary: '#E2E8F0',
    accentHex: '#477699',
    slitGlowHex: '#93C5FD',
  },
  night: {
    category: 'night',
    label: '夜行',
    enLabel: 'NOCTURNE',
    materialName: '深靛哑光绒面 · 月光银箔',
    frameBgLight: '#ECEEF6',
    frameBgDark: '#121524',
    bevelPrimary: '#818CF8',
    bevelSecondary: '#CBD5E1',
    accentHex: '#5B67B2',
    slitGlowHex: '#A5B4FC',
  },
  emotion: {
    category: 'emotion',
    label: '情绪',
    enLabel: 'FEELING',
    materialName: '珍珠母贝微光 · 柔和折彩',
    frameBgLight: '#F5F0F6',
    frameBgDark: '#1C1622',
    bevelPrimary: '#C4A7E7',
    bevelSecondary: '#F2D7EE',
    accentHex: '#8E6EB8',
    slitGlowHex: '#E0C3FC',
  },
  self: {
    category: 'self',
    label: '自我',
    enLabel: 'STILLNESS',
    materialName: '鼠尾草棉纸 · 温润淡铜',
    frameBgLight: '#EFF4F0',
    frameBgDark: '#141D18',
    bevelPrimary: '#7BA891',
    bevelSecondary: '#C5DEC9',
    accentHex: '#4F856B',
    slitGlowHex: '#99D5B8',
  },
  social: {
    category: 'social',
    label: '社交',
    enLabel: 'SPARK',
    materialName: '暖珊瑚磨砂亚克力 · 镜面微棱',
    frameBgLight: '#F8F0EE',
    frameBgDark: '#211716',
    bevelPrimary: '#E08B7B',
    bevelSecondary: '#F7CFC6',
    accentHex: '#C56453',
    slitGlowHex: '#F9B4A6',
  },
};

export const SEASONAL_MATERIAL_STYLE = {
  label: '时节限定',
  enLabel: 'SEASONAL EDITION',
  materialName: '冷箔水晶棱镜 · 时节压花',
  frameBgLight: '#F2F6FA',
  frameBgDark: '#111926',
  bevelPrimary: '#93C5FD',
  bevelSecondary: '#F5D0FE',
  accentHex: '#4E82C4',
  slitGlowHex: '#BAE6FD',
};

export interface CardDefinition {
  id: string;
  cardCode: string;             // 如 LP-0288
  title: string;                // 卡片名：人生复职日
  subtitle: string;             // 极简副标题 / 氛围短语
  seriesId: string;             // 所属 6 张小系列 ID
  seriesName: string;
  editionType: CardEditionType; // 'daily' | 'seasonal'
  eventCategory: EventCategoryId;
  seasonalLabel?: string;       // 如 '2026 · 初雪限定'
  seasonalTheme?: SeasonalThemeId;
  taskTitle: string;            // 极轻具象动作（15-25字）
  roastSubtitle: string;        // 网感补刀（搞怪或真诚，绝不说教）
  completionEcho: string;       // 完成后专属情绪回响（取代 XP！）
  quote: string;                // 卡片留白寄语
  taskDescription: string;
  taskDurationMinutes: number;
  fallbackPlan: string;         // 低电量平替方案（同一张卡内减压，不做换卡重抽）
  safetyNotes?: string;
  alternatives?: string[];
  budgetLevel: BudgetLevel;
  indoorOutdoor: IndoorOutdoorType;
  socialIntensity: SocialIntensityType;
  energyLevel: EnergyLevelType;
  requiresPurchase?: boolean;
  requiresStrangerInteraction?: boolean;
  recordPrompt?: string;
  recordQuickReplies?: string[];
  tags: string[];
  ipId: IpCharacterId;
  characterIds?: IpCharacterId[];
  isCharacterFree?: boolean;
  assetVersion: number;
  manifestUrl?: string;
  editorialStatus: EditorialStatus;
  previewImage: any;
  backgroundImage: any;
  midgroundImage?: any;
  subjectImage: any;
  structureImage?: any;
  hasLayeredArt: boolean;
  backLiningImage?: any;
}

export interface SeriesDefinition {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  description: string;
  editionType: CardEditionType;
  featuredIpId: IpCharacterId;
  accentColor: string;
  reward3dTitle: string;
  reward3dSubtitle: string;
  reward3dModelUrl: string;
  reward3dAccentHex: string;
  cardIds: string[];
}

export interface UserCardInstance {
  instanceId: string;           // 中心化格式唯一 ID（如 LPI-20261219-XXXXXX）
  cardId: string;
  cardVersion: number;          // 锁定资产版本，保障历史记忆不被更新覆盖
  idempotencyKey?: string;
  drawDate?: string;            // YYYY-MM-DD 自然日标识，严格每日一抽
  status: UserCardStatus;
  obtainedAt: string;
  drawnAt: string;
  acceptedAt?: string;
  deferredAt?: string;
  unlockedMemoryAt?: string;
  completedAt?: string;
  collectedAt?: string;
  skippedAt?: string;
  personalSerialNumber?: number;// 个人唯一收藏序号（如 我的第 001 张）
  /** @deprecated 仅兼容旧版一次性迁移 */
  memoryText?: string;
  /** @deprecated 仅兼容旧版一次性迁移 */
  memoryPhotoUri?: string;
  isFavorite?: boolean;
  physicalCardInterested?: boolean;
  shareId?: string;
  sourceType?: 'daily_pack' | 'demo_seed';
}
