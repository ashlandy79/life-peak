import type {
  CardDefinition,
  CardDimensionScores,
  IpCharacterId,
} from '../types/card';

export type IpFilterKey = 'all' | 'molo' | 'yunmeng' | 'lanmei' | 'shuidi' | 'none';

export interface IpFilterOption {
  key: IpFilterKey;
  label: string;
  shortName: string;
  emoji: string;
  accentColor: string;
}

export const IP_FILTERS: IpFilterOption[] = [
  { key: 'all', label: '全部', shortName: '全部', emoji: '✦', accentColor: '#94A3B8' },
  { key: 'molo', label: '🍄 蘑乐', shortName: '蘑乐', emoji: '🍄', accentColor: '#38BDF8' },
  { key: 'yunmeng', label: '☁️ 云梦', shortName: '云梦', emoji: '☁️', accentColor: '#C084FC' },
  { key: 'lanmei', label: '🫐 蓝莓', shortName: '蓝莓', emoji: '🫐', accentColor: '#60A5FA' },
  { key: 'shuidi', label: '💧 水滴', shortName: '水滴', emoji: '💧', accentColor: '#34D399' },
  { key: 'none', label: '✦ 无角色', shortName: '无角色', emoji: '✦', accentColor: '#D4A55D' },
];

export type LifeCategoryKey =
  | 'all'
  | 'food'
  | 'travel'
  | 'social'
  | 'night'
  | 'self'
  | 'emotion';

export interface LifeCategoryOption {
  key: LifeCategoryKey;
  label: string;
}

export const LIFE_CATEGORY_FILTERS: LifeCategoryOption[] = [
  { key: 'all', label: '全部类别' },
  { key: 'food', label: '食物' },
  { key: 'travel', label: '出行' },
  { key: 'social', label: '社交' },
  { key: 'night', label: '夜间' },
  { key: 'self', label: '自我' },
  { key: 'emotion', label: '情绪' },
];

const IP_CYCLE: Exclude<IpFilterKey, 'all' | 'none'>[] = [
  'molo',
  'yunmeng',
  'lanmei',
  'shuidi',
];

function normalizeIpId(id?: string): Exclude<IpFilterKey, 'all'> | null {
  if (!id) return null;
  if (id === 'molo' || id === 'yunmeng' || id === 'lanmei' || id === 'shuidi' || id === 'none') {
    return id;
  }
  // 兼容历史演示卡片旧代号
  if (id === 'sprout') return 'shuidi';
  if (id === 'moko') return 'yunmeng';
  if (id === 'foxton') return 'lanmei';
  return null;
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * 解析卡片关联的所有官方 IP 主演（支持蘑乐 / 云梦 / 蓝莓 / 水滴 与无角色卡 none）。
 */
export function resolveCardIpIds(
  card?: Partial<CardDefinition> | null
): Exclude<IpFilterKey, 'all'>[] {
  if (!card) return ['molo'];
  if (card.isCharacterFree) return ['none'];

  const set = new Set<Exclude<IpFilterKey, 'all'>>();
  if (Array.isArray(card.characterIds)) {
    card.characterIds.forEach((id) => {
      const norm = normalizeIpId(id);
      if (norm) set.add(norm);
    });
  }
  const primaryNorm = normalizeIpId(card.ipId);
  if (primaryNorm) {
    set.add(primaryNorm);
  }

  if (set.size > 0) {
    return Array.from(set);
  }

  const joined = `${card.title || ''} ${(card.tags || []).join(' ')}`.toLowerCase();
  if (joined.includes('无角色')) return ['none'];
  if (joined.includes('蓝莓')) return ['lanmei'];
  if (joined.includes('云梦') || joined.includes('夜') || joined.includes('梦')) return ['yunmeng'];
  if (joined.includes('水滴') || joined.includes('植物') || joined.includes('森林') || joined.includes('雨')) {
    return ['shuidi'];
  }
  if (joined.includes('蘑乐') || joined.includes('甜品') || joined.includes('日落')) {
    return ['molo'];
  }

  const h = stableHash(card.id || card.cardCode || 'lifepack');
  return [IP_CYCLE[h % IP_CYCLE.length]];
}

export function cardMatchesIpFilter(
  card: CardDefinition,
  filterKey: IpFilterKey | IpCharacterId
): boolean {
  if (filterKey === 'all') return true;
  const norm = normalizeIpId(filterKey);
  if (!norm) return false;
  return resolveCardIpIds(card).includes(norm);
}

export function cardMatchesLifeCategory(
  card: CardDefinition,
  categoryKey: LifeCategoryKey
): boolean {
  if (categoryKey === 'all') return true;
  const joined = `${(card.tags || []).join(' ')} ${card.seriesName || ''} ${card.title || ''}`;
  switch (categoryKey) {
    case 'food':
      return /食物|吃|喝|火锅|饮料|甜品|餐|美食|茶|咖啡/.test(joined);
    case 'travel':
      return /出行|漫游|散步|出门|地铁|街|路|城市|自然|日落|公园/.test(joined);
    case 'social':
      return /社交|朋友|陌生|夸|问候|搭讪|对话|纸条/.test(joined);
    case 'night':
      return /夜间|夜|睡前|星|灯火|晚|梦|关机/.test(joined);
    case 'self':
      return /自我|独处|放空|研究|摸鱼|养生|手账|日常/.test(joined);
    case 'emotion':
      return /情绪|治愈|疗愈|委屈|开心|走秀|厉害|放松|温柔/.test(joined);
    default:
      return true;
  }
}

export function getIpDisplayLabel(ipId?: IpCharacterId): string {
  const norm = normalizeIpId(ipId);
  const found = IP_FILTERS.find((item) => item.key === norm);
  return found ? found.label : '✦ 无角色';
}

/**
 * 获取卡片的趣味维度分数（荒谬度 / 治愈度 / 社死度）。
 */
export function getCardDimensionScores(
  card?: Partial<CardDefinition> | null
): CardDimensionScores {
  if (!card) {
    return { absurdity: 50, healing: 50, social: 40 };
  }
  if (card.dimensionScores) {
    return {
      absurdity: Math.max(0, Math.min(100, Math.round(card.dimensionScores.absurdity))),
      healing: Math.max(0, Math.min(100, Math.round(card.dimensionScores.healing))),
      social: Math.max(0, Math.min(100, Math.round(card.dimensionScores.social))),
    };
  }

  const tagsText = `${card.title || ''} ${card.quote || ''} ${(card.tags || []).join(' ')}`;
  const h = stableHash(card.id || card.cardCode || card.title || 'lp');

  let absurdity = 38 + (h % 25);
  let healing = 42 + ((h >> 3) % 25);
  let social = 28 + ((h >> 5) % 22);

  if (/荒谬|抽象|离谱|怪|判官|盲选|多坐|误闯/.test(tagsText)) absurdity += 34;
  if (/治愈|疗愈|自然|森林|冥想|雨声|温柔|暖|日落|独处|放空|享福/.test(tagsText)) healing += 32;
  if (/社死|社交|陌生|夸夸|问候|出门|火锅/.test(tagsText) || card.requiresStrangerInteraction) {
    social += 36;
  }

  return {
    absurdity: Math.min(99, absurdity),
    healing: Math.min(99, healing),
    social: Math.min(99, social),
  };
}
