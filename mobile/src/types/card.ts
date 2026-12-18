export type UserCardStatus =
  | 'SEALED'           // 刚抽出/待接受
  | 'ACTIVE'           // 进行中任务
  | 'COMPLETED'        // 任务完成（待留记忆或直接领取）
  | 'COLLECTED';       // 已正式入册

export type WeatherType = 'sunny' | 'rainy' | 'cloudy' | 'snowy' | 'windy' | 'any';
export type TimeSlotType = 'morning' | 'afternoon' | 'evening' | 'late_night' | 'any';
export type MoodType = 'happy' | 'tired' | 'anxious' | 'bored' | 'curious' | 'calm' | 'any';
export type LocationType = 'indoor' | 'outdoor' | 'commute' | 'cafe' | 'home' | 'any';
export type PressureFitType = 'low' | 'numb' | 'high';
export type MobilityType = 'still' | 'nearby' | 'explore';

export interface CardContextMatch {
  weatherSuitability?: WeatherType[];
  timeSlots?: TimeSlotType[];
  moodTags?: MoodType[];
  mbtiAffinity?: string[];
  locationType?: LocationType[];
  pressureFit?: PressureFitType[];
  mobility?: MobilityType;
  hotTopicTag?: string;
  hotTopicSource?: string;
}

export type IpCharacterId =
  | 'molo'
  | 'yunmeng'
  | 'lanmei'
  | 'shuidi'
  | 'none'
  | 'sprout'
  | 'moko'
  | 'foxton';
export type CardArtCategory = 'daily_event' | 'meme_parody' | 'still_life';
export type CardPoolType = 'official' | 'friend_gift' | 'community';

export interface CardDimensionScores {
  absurdity: number; // 荒谬度 (0-100)
  healing: number;   // 治愈度 (0-100)
  social: number;    // 社死/社交度 (0-100)
}

export type EditorialStatus = 'draft' | 'review' | 'approved' | 'deprecated';
export type BudgetLevel = 'free' | 'low' | 'optional';
export type IndoorOutdoorType = 'indoor' | 'outdoor' | 'either';
export type SocialIntensityType = 'solo' | 'light' | 'social';
export type EnergyLevelType = 'low' | 'medium' | 'high';

export interface CardDefinition {
  id: string;
  cardCode: string;           // 如 LP-0027 或 #027
  title: string;              // 标题：奇遇特饮、夜宵猫行者等
  subtitle: string;
  seriesId: string;
  seriesName: string;
  quote: string;              // 卡面短句：生活很荒唐，但你可以很酷
  taskTitle: string;          // 关联任务标题
  taskDescription: string;    // 关联任务详细说明
  taskDurationMinutes?: number;// 建议时间（如 15 分钟）
  fallbackPlan?: string;      // 偷懒平替方案（低心理负担退路）
  safetyNotes?: string;       // 安全边界提示（户外/夜间/饮食/社交敏感任务必有）
  alternatives?: string[];    // 免费/室内/独处等零压力替代方案列表
  budgetLevel?: BudgetLevel;
  indoorOutdoor?: IndoorOutdoorType;
  socialIntensity?: SocialIntensityType;
  energyLevel?: EnergyLevelType;
  isCharacterFree?: boolean;  // 无角色艺术/器物/风景/概念卡标记
  recordPrompt?: string;      // 卡片专属解封灵魂一问
  recordQuickReplies?: string[]; // 一键情绪快答标签
  resonanceHook?: string;     // 抽中时“被看穿”共鸣短评
  requiresPurchase?: boolean;
  requiresStrangerInteraction?: boolean;
  tags: string[];             // 标签：自然、独处、美食
  ipId?: IpCharacterId;
  characterIds?: IpCharacterId[];
  artCategory?: CardArtCategory;
  poolType?: CardPoolType;
  dimensionScores?: CardDimensionScores;
  assetVersion?: number;      // 内容/资产版本，新旧实例互不篡改
  manifestUrl?: string;       // 远端资产 manifest 地址（预留）
  editorialStatus?: EditorialStatus;
  previewImage: any;          // 本地 require 或远程 url
  backgroundImage?: any;      // 环境背景图
  midgroundImage?: any;       // 中景漂浮层（L2/L3 预留）
  subjectImage?: any;        // 透明主体图
  structureImage?: any;      // 透明结构白线轮廓发光层
  hasLayeredArt?: boolean;   // 是否具备真实前景/背景 2.5D 拆层素材
  backLiningImage?: any;
  tier?: 'rare' | 'advanced' | 'common';
  rarityTag?: 'UR' | 'SSR' | 'SR' | 'R';
  contextMatch?: CardContextMatch;
}

export interface UserCardInstance {
  instanceId: string;
  cardId: string;
  cardVersion?: number;       // 抽中/换卡时锁定的卡面版本号，保护历史记忆不被资产更新篡改
  idempotencyKey?: string;    // 抽卡提交幂等键，防止重复连点或回调重放产生脏实例
  status: UserCardStatus;
  obtainedAt: string;         // ISO 时间（兼容历史字段）
  drawnAt?: string;           // 正式抽中时间 ISO
  acceptedAt?: string;
  deferredAt?: string;        // 暂存/稍后再做时间（零惩罚）
  completedAt?: string;
  collectedAt?: string;       // 正式收进卡册时间 ISO
  personalSerialNumber?: number; // 用户个人唯一收藏序号（如 1 -> 我的第 001 张）
  /** @deprecated 仅保留用于历史实例一次性迁移，新记忆请读写 MemoryRepository */
  memoryText?: string;
  /** @deprecated 仅保留用于历史实例一次性迁移，新记忆请读写 MemoryRepository */
  memoryPhotoUri?: string;
  isFavorite?: boolean;
  memoryMediaType?: 'photo' | 'live_photo' | 'video';
  memoryVideoUri?: string;
  shareId?: string;
  sourceType?: 'pack' | 'qr_gift' | 'trade_swap' | 'postcard_copy' | 'draft_pack';
  fromUserNickname?: string;
  xpAwarded?: boolean;
  puzzleAwarded?: boolean;    // 拼图碎片一次性发放防重标志
}
