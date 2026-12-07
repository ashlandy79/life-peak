import type {
  CardDefinition,
  CardDimensionScores,
  IpCharacterId,
} from '../types/card';

export type IpFilterKey = 'all' | 'sprout' | 'moko' | 'foxton' | 'molo';

export interface IpFilterOption {
  key: IpFilterKey;
  label: string;
  shortName: string;
  emoji: string;
  accentColor: string;
}

export const IP_FILTERS: IpFilterOption[] = [
  { key: 'all', label: '全部', shortName: '全部', emoji: '✦', accentColor: '#94A3B8' },
  { key: 'sprout', label: '🌱 芽芽', shortName: '芽芽', emoji: '🌱', accentColor: '#4ADE80' },
  { key: 'moko', label: '🎧 墨卷', shortName: '墨卷', emoji: '🎧', accentColor: '#C084FC' },
  { key: 'foxton', label: '🎀 狐不服', shortName: '狐不服', emoji: '🎀', accentColor: '#FB923C' },
  { key: 'molo', label: '🍄 蘑乐', shortName: '蘑乐', emoji: '🍄', accentColor: '#38BDF8' },
];

const IP_CYCLE: Exclude<IpCharacterId, 'none'>[] = ['sprout', 'moko', 'foxton', 'molo'];

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * 解析卡片关联的所有 IP 主演（支持单 IP `ipId` 与双 IP 同框 `characterIds`）。
 * 若元数据缺失则基于标签与卡号做确定性兜底映射。
 */
export function resolveCardIpIds(card?: Partial<CardDefinition> | null): IpCharacterId[] {
  if (!card) return ['sprout'];

  const set = new Set<IpCharacterId>();
  if (Array.isArray(card.characterIds)) {
    card.characterIds.forEach((id) => {
      if (id === 'sprout' || id === 'moko' || id === 'foxton' || id === 'molo' || id === 'none') {
        set.add(id);
      }
    });
  }
  if (
    card.ipId === 'sprout' ||
    card.ipId === 'moko' ||
    card.ipId === 'foxton' ||
    card.ipId === 'molo' ||
    card.ipId === 'none'
  ) {
    set.add(card.ipId);
  }

  if (set.size > 0) {
    return Array.from(set);
  }

  const joined = `${card.title || ''} ${(card.tags || []).join(' ')}`.toLowerCase();
  if (joined.includes('植物') || joined.includes('森林') || joined.includes('自然') || joined.includes('花')) {
    return ['sprout'];
  }
  if (joined.includes('夜') || joined.includes('火锅') || joined.includes('梦') || joined.includes('冥想')) {
    return ['moko'];
  }
  if (joined.includes('荒谬') || joined.includes('都市') || joined.includes('城市') || joined.includes('饮料')) {
    return ['foxton'];
  }
  if (joined.includes('甜品') || joined.includes('友情') || joined.includes('快乐') || joined.includes('日落')) {
    return ['molo'];
  }

  const h = stableHash(card.id || card.cardCode || 'lifepack');
  return [IP_CYCLE[h % IP_CYCLE.length]];
}

export function cardMatchesIpFilter(
  card: CardDefinition,
  filterKey: IpFilterKey
): boolean {
  if (filterKey === 'all') return true;
  return resolveCardIpIds(card).includes(filterKey);
}

export function getIpDisplayLabel(ipId?: IpCharacterId): string {
  const found = IP_FILTERS.find((item) => item.key === ipId);
  return found ? found.label : '✦ 奇遇彩蛋';
}

/**
 * 获取卡片的趣味维度分数（荒谬度 / 治愈度 / 社死度）。
 * 若卡面未显式配置，则按标签与卡片特性做确定性计算。
 */
export function getCardDimensionScores(card?: Partial<CardDefinition> | null): CardDimensionScores {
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

  if (/荒谬|抽象|离谱|怪|判官|盲选|多坐/.test(tagsText)) absurdity += 34;
  if (/治愈|疗愈|自然|森林|冥想|雨声|温柔|暖|日落|独处|放空/.test(tagsText)) healing += 32;
  if (/社死|社交|陌生|夸夸|问候|出门|火锅/.test(tagsText) || card.requiresStrangerInteraction) {
    social += 36;
  }

  return {
    absurdity: Math.min(99, absurdity),
    healing: Math.min(99, healing),
    social: Math.min(99, social),
  };
}
