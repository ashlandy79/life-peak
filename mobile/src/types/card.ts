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

export type IpCharacterId = 'sprout' | 'moko' | 'foxton' | 'molo' | 'none';
export type CardArtCategory = 'daily_event' | 'meme_parody' | 'still_life';
export type CardPoolType = 'official' | 'friend_gift' | 'community';

export interface CardDimensionScores {
  absurdity: number; // 荒谬度 (0-100)
  healing: number;   // 治愈度 (0-100)
  social: number;    // 社死/社交度 (0-100)
}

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
  previewImage: any;          // 本地 require 或远程 url
  backgroundImage?: any;      // 环境背景图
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
  status: UserCardStatus;
  obtainedAt: string;         // ISO 时间
  acceptedAt?: string;
  completedAt?: string;
  memoryText?: string;        // 用户写的个人手账记忆
  memoryPhotoUri?: string;    // 用户相册选图
  isFavorite?: boolean;
  memoryMediaType?: 'photo' | 'live_photo' | 'video';
  memoryVideoUri?: string;
  shareId?: string;
  sourceType?: 'pack' | 'qr_gift' | 'trade_swap' | 'postcard_copy' | 'draft_pack';
  fromUserNickname?: string;
  xpAwarded?: boolean;
}
