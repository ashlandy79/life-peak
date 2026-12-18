// managment/src/core/packRarityPresets.ts
// 4 档品质差异化拆包演出配置表（管理端 & 移动端通用）

export type PackRarityTier = 'common' | 'rare' | 'epic' | 'secret';

export interface PackRarityFxSpec {
  id: PackRarityTier;
  label: string;
  shortLabel: string;
  /** 射线色板（取代默认彩虹，或叠加定制色调） */
  bands: string[];
  /** 撕口渗光触发阈值 (0..1) */
  leakThreshold: number;
  /** 撕到一半的“悬念预兆”（暗场/顿挫）开关 */
  spotlightDimOpacity: number;
  /** 撕裂中震颤增益 */
  tearingShake: number;
  /** 破袋彩纸粒子比例 (0..1 of 220) */
  particleRatio: number;
  /** 粒子重力缩放（<1 为慢动作滞空） */
  particleGravityScale: number;
  /** 是否触发破袋全屏星环/闪烁爆发 */
  burstFlashColor: string | null;
  burstRingColor: string | null;
  /** 是否破袋瞬时震屏 */
  screenShakePx: number;
  /** 卡片出场阶段一悬停延时 (s) */
  revealHoldSec: number;
  /** 卡片放大落定时是否附加 360 旋转亮相 */
  spinRevealDeg: number;
  /** 音效能量倍率 */
  audioBoost: number;
}

export const PACK_RARITY_PRESETS: Record<PackRarityTier, PackRarityFxSpec> = {
  common: {
    id: 'common',
    label: '普通 · 柔彩星尘',
    shortLabel: '普通',
    bands: ['#7dd3fc', '#a5b4fc', '#f9a8d4', '#fde68a', '#6ee7b7', '#c4b5fd', '#67e8f9'],
    leakThreshold: 0.22,
    spotlightDimOpacity: 0.06,
    tearingShake: 0.65,
    particleRatio: 0.48,
    particleGravityScale: 0.96,
    burstFlashColor: 'rgba(125, 211, 252, 0.18)',
    burstRingColor: 'rgba(125, 211, 252, 0.62)',
    screenShakePx: 1,
    revealHoldSec: 0.22,
    spinRevealDeg: 0,
    audioBoost: 0.82,
  },
  rare: {
    id: 'rare',
    label: '稀有 · 虹彩流光',
    shortLabel: '稀有',
    bands: ['#ff3d6e', '#ff8a3d', '#ffd34d', '#4fd9a0', '#4fb2ff', '#8b6cff', '#ff5cc8'],
    leakThreshold: 0.12,
    spotlightDimOpacity: 0.15,
    tearingShake: 1.0,
    particleRatio: 0.75,
    particleGravityScale: 0.95,
    burstFlashColor: 'rgba(103, 232, 249, 0.24)',
    burstRingColor: 'rgba(103, 232, 249, 0.7)',
    screenShakePx: 2,
    revealHoldSec: 0.28,
    spinRevealDeg: 0,
    audioBoost: 1.15,
  },
  epic: {
    id: 'epic',
    label: '史诗 · 炽金预兆',
    shortLabel: '史诗',
    bands: ['#fef08a', '#facc15', '#f59e0b', '#fb923c', '#38bdf8', '#fde047', '#f472b6'],
    leakThreshold: 0.08,
    spotlightDimOpacity: 0.36,
    tearingShake: 1.45,
    particleRatio: 1.0,
    particleGravityScale: 0.82,
    burstFlashColor: 'rgba(250, 204, 21, 0.36)',
    burstRingColor: 'rgba(251, 191, 36, 0.9)',
    screenShakePx: 5,
    revealHoldSec: 0.32,
    spinRevealDeg: 360,
    audioBoost: 1.38,
  },
  secret: {
    id: 'secret',
    label: '隐藏 · 极光终章',
    shortLabel: '隐藏',
    bands: ['#67e8f9', '#c084fc', '#f472b6', '#fde047', '#38bdf8', '#a855f7', '#ffffff'],
    leakThreshold: 0.04,
    spotlightDimOpacity: 0.62,
    tearingShake: 1.85,
    particleRatio: 1.0,
    particleGravityScale: 0.62,
    burstFlashColor: 'rgba(192, 132, 252, 0.48)',
    burstRingColor: 'rgba(224, 242, 254, 0.96)',
    screenShakePx: 8,
    revealHoldSec: 0.38,
    spinRevealDeg: 360,
    audioBoost: 1.65,
  },
};

export function resolvePackRarityFromCard(card?: {
  tier?: string;
  tags?: string[];
  rarityTag?: string;
}): PackRarityTier {
  if (!card) return 'rare';
  const tagsLower = (card.tags || []).map((t) => t.toLowerCase());
  const rarityTag = (card.rarityTag || '').toLowerCase();
  if (
    tagsLower.includes('secret') ||
    tagsLower.includes('隐藏') ||
    rarityTag === 'ur' ||
    rarityTag === 'sp' ||
    rarityTag === 'secret'
  ) {
    return 'secret';
  }
  if (
    tagsLower.includes('epic') ||
    tagsLower.includes('史诗') ||
    rarityTag === 'ssr' ||
    card.tier === 'advanced'
  ) {
    return 'epic';
  }
  if (card.tier === 'common') return 'common';
  return 'rare';
}
