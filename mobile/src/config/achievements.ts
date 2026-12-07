import type { RimColorType } from '../core/tcgTypes';

export type ExplorerRewardType = 'destiny_draft_pack' | 'rim_cosmetic' | 'back_theme' | 'bonus_xp';

export type PolaroidThemeId = 'classic' | 'midnight-warm' | 'aurora-paper';

export interface ExplorerLevelDef {
  level: number;
  title: string;
  minXp: number;
  badgeEmoji: string;
}

export interface ExplorerLevelInfo {
  level: number;
  title: string;
  badgeEmoji: string;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number | null;
  progressPercent: number;
}

export const EXPLORER_LEVELS: ExplorerLevelDef[] = [
  { level: 1, title: '见习奇遇观察员', minXp: 0, badgeEmoji: '🌱' },
  { level: 2, title: '城市漫游试吃官', minXp: 80, badgeEmoji: '🥤' },
  { level: 3, title: '都市奇遇实习生', minXp: 160, badgeEmoji: '⚡' },
  { level: 4, title: '荒谬日常鉴赏家', minXp: 320, badgeEmoji: '🎭' },
  { level: 5, title: '全息时空收藏家', minXp: 550, badgeEmoji: '💎' },
  { level: 6, title: '生活奇遇主理人', minXp: 850, badgeEmoji: '👑' },
];

export const XP_RULES = {
  common: 20,
  advanced: 40,
  rare: 80,
  first_qr_scan: 30,
} as const;

export function getExplorerLevelInfo(xp: number): ExplorerLevelInfo {
  const safeXp = Math.max(0, Math.floor(xp || 0));
  let current = EXPLORER_LEVELS[0];
  let next: ExplorerLevelDef | null = EXPLORER_LEVELS[1] || null;

  for (let i = 0; i < EXPLORER_LEVELS.length; i++) {
    if (safeXp >= EXPLORER_LEVELS[i].minXp) {
      current = EXPLORER_LEVELS[i];
      next = EXPLORER_LEVELS[i + 1] || null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      badgeEmoji: current.badgeEmoji,
      totalXp: safeXp,
      currentLevelXp: safeXp - current.minXp,
      nextLevelXp: null,
      progressPercent: 100,
    };
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const currentInLevel = safeXp - current.minXp;
  return {
    level: current.level,
    title: current.title,
    badgeEmoji: current.badgeEmoji,
    totalXp: safeXp,
    currentLevelXp: safeXp,
    nextLevelXp: next.minXp,
    progressPercent: Math.min(100, Math.max(0, Math.round((currentInLevel / span) * 100))),
  };
}

export interface UnlockableRimOption {
  id: 'default' | Extract<RimColorType, 'gold' | 'rainbow'>;
  label: string;
  description: string;
  previewHex: string;
}

export const UNLOCKABLE_RIMS: UnlockableRimOption[] = [
  {
    id: 'default',
    label: '经典默认流光',
    description: '跟随卡片自身稀有度呈现对应流光框',
    previewHex: '#67E8F9',
  },
  {
    id: 'gold',
    label: '红领结 · 流金边框',
    description: '狐不服首席律助限定：沉稳烫金微光护框',
    previewHex: '#F59E0B',
  },
  {
    id: 'rainbow',
    label: '星空全息虹彩',
    description: '星空大满贯限定：7 色棱镜渐变动感流光',
    previewHex: '#EC4899',
  },
];

export interface UnlockableBackThemeOption {
  id: PolaroidThemeId;
  label: string;
  description: string;
  previewHex: string;
}

export const UNLOCKABLE_BACK_THEMES: UnlockableBackThemeOption[] = [
  {
    id: 'classic',
    label: '经典暖白相纸',
    description: '细腻棉质手账纸张，复古火漆盖章',
    previewHex: '#F5F2EB',
  },
  {
    id: 'midnight-warm',
    label: '深夜暖光内衬',
    description: '深夜琥珀暖光暗纹相纸，夜晚写字更有氛围',
    previewHex: '#3B2818',
  },
  {
    id: 'aurora-paper',
    label: '极光星尘内衬',
    description: '破冰行动限定：深空极光渐变相纸',
    previewHex: '#0F2942',
  },
];

export type AchievementCategory = 'series_collection' | 'ip_collection' | 'milestone';

export type AchievementConditionType =
  | 'total_unseal_count'
  | 'series_complete'
  | 'absurd_unseal_count'
  | 'night_food_unseal_count'
  | 'ip_collection';

export interface AchievementDefinition {
  id: string;
  category: AchievementCategory;
  icon: string;
  title: string;
  roastDescription: string;
  conditionType: AchievementConditionType;
  targetSeriesName?: string;
  targetIpId?: 'sprout' | 'moko' | 'foxton' | 'molo';
  targetValue: number;
  rewardType: ExplorerRewardType;
  rewardId?: string;
  rewardText: string;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'ach-first-unseal',
    category: 'milestone',
    icon: '✨',
    title: '破冰行动派',
    roastDescription: '在现实中完成并解封第 1 张奇遇卡。推门走出去那一秒，你就已经赢了九成退堂鼓选手。',
    conditionType: 'total_unseal_count',
    targetValue: 1,
    rewardType: 'back_theme',
    rewardId: 'aurora-paper',
    rewardText: '解锁「极光星尘」卡背内衬',
  },
  {
    id: 'ach-series-ip-first',
    category: 'series_collection',
    icon: '👑',
    title: 'IP 首批典藏 · 系列制霸',
    roastDescription: '集齐并解封「日常奇遇 · IP 首批典藏」全部卡片。4 只小家伙已被你挨个拐回家。',
    conditionType: 'series_complete',
    targetSeriesName: '日常奇遇 · IP 首批典藏',
    targetValue: 4,
    rewardType: 'destiny_draft_pack',
    rewardId: 'pack-destiny-draft',
    rewardText: '限定「命运 3 选 1」主题卡包 × 1',
  },
  {
    id: 'ach-series-starlight',
    category: 'series_collection',
    icon: '🌌',
    title: '星空漫游 · 全系列大满贯',
    roastDescription: '集齐并解封「星空漫游 · 01」系列全部 12 张奇遇。别人熬夜玩手机，你熬夜收集宇宙。',
    conditionType: 'series_complete',
    targetSeriesName: '星空漫游 · 01',
    targetValue: 12,
    rewardType: 'rim_cosmetic',
    rewardId: 'rainbow',
    rewardText: '解锁「星空全息虹彩」边框',
  },
  {
    id: 'ach-living-buddha',
    category: 'milestone',
    icon: '🧘',
    title: '当代活佛',
    roastDescription: '累计解封 3 张「荒谬/抽象」标签或荒谬度 ≥ 80 的卡片。天塌了你都能端着咖啡拍照。',
    conditionType: 'absurd_unseal_count',
    targetValue: 3,
    rewardType: 'destiny_draft_pack',
    rewardId: 'pack-destiny-draft',
    rewardText: '限定「命运 3 选 1」主题卡包 × 1',
  },
  {
    id: 'ach-midnight-diner',
    category: 'milestone',
    icon: '🍲',
    title: '深夜碳水信徒',
    roastDescription: '在晚间时段（20:00 - 04:00）解封 2 张美食/甜品类卡片。体重秤已经对你放弃治疗。',
    conditionType: 'night_food_unseal_count',
    targetValue: 2,
    rewardType: 'back_theme',
    rewardId: 'midnight-warm',
    rewardText: '解锁「深夜暖光」卡背内衬',
  },
  {
    id: 'ach-foxton-chief',
    category: 'ip_collection',
    icon: '🦊',
    title: '狐不服首席律助',
    roastDescription: '集齐并解封 3 张「狐不服」参演卡片。老板画的大饼已经骗不到你了。',
    conditionType: 'ip_collection',
    targetIpId: 'foxton',
    targetValue: 3,
    rewardType: 'rim_cosmetic',
    rewardId: 'gold',
    rewardText: '解锁「红领结·流金」专属边框',
  },
];
