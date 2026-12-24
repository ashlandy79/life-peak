import type {
  CardDefinition,
  EventCategoryId,
  IpCharacterId,
} from '../types/card';

/**
 * LIFE PACK V2.1 — 统一原创 IP 角色档案与 6 大事件分类筛选
 * 阶段一主推 1 号核心 IP「蓝莓」，其余 3 位（云梦/蘑乐/水滴）作为系列伙伴规范沉淀，彻底清除旧动物 IP。
 */

export type IpFilterKey = 'all' | 'lanmei' | 'yunmeng' | 'molo' | 'shuidi' | 'none';

export interface IpCharacterProfile {
  id: Exclude<IpFilterKey, 'all' | 'none'>;
  name: string;
  enName: string;
  roleBadge: string;
  tagline: string;
  personality: string;
  catchphrase: string;
  visualAnchor: string;
  accentColor: string;
  stickerAsset: any;
  isFlagship?: boolean;
  seriesCode: string;
}

export const IP_PROFILES: IpCharacterProfile[] = [
  {
    id: 'lanmei',
    name: '蓝莓',
    enName: 'Lanmei',
    roleBadge: '首发主 IP · SERIES 01',
    tagline: '冷脸嘴硬心软的边界感品鉴师',
    personality: '挑剔、独立、审美敏锐、嘴上嫌麻烦却总陪你认真收尾',
    catchphrase: '“可以，但今天先做好这一件就够了。”',
    visualAnchor: '深蓝果霜蓝莓帽 + 星形果脐 + 深棕齐刘海 + 链条透明圆包',
    accentColor: '#3B5998',
    stickerAsset: require('../../assets/stickers/ip_lanmei.png'),
    isFlagship: true,
    seriesCode: 'SERIES 01',
  },
  {
    id: 'yunmeng',
    name: '云梦',
    enName: 'Yunmeng',
    roleBadge: '伙伴登场 · SERIES 02',
    tagline: '把心事寄给月亮的温柔夜航员',
    personality: '细腻、浪漫、慢热、总能发现微小而发光的瞬间',
    catchphrase: '“没说出口的话，先寄给今晚的月亮。”',
    visualAnchor: '蓬松白云弯月帽 + 银白淡紫双麻花辫 + 透明星珠云朵包',
    accentColor: '#8E6EB8',
    stickerAsset: require('../../assets/stickers/ip_yunmeng.png'),
    seriesCode: 'SERIES 02',
  },
  {
    id: 'molo',
    name: '蘑乐',
    enName: 'Molo',
    roleBadge: '伙伴登场 · SERIES 03',
    tagline: '半睡半醒却把普通日子吃成节日的行动派',
    personality: '松弛、好哄、热爱烟火气与即兴分享快乐',
    catchphrase: '“先吃一口，烦恼等会儿再说。”',
    visualAnchor: '天蓝白波点果冻边蘑菇帽 + 燕麦棕微卷发 + 透明糖果包',
    accentColor: '#C67A32',
    stickerAsset: require('../../assets/stickers/ip_molo.png'),
    seriesCode: 'SERIES 03',
  },
  {
    id: 'shuidi',
    name: '水滴',
    enName: 'Shuidi',
    roleBadge: '时节限定 · SEASONAL',
    tagline: '安静保存雨声与微光的独处收藏家',
    personality: '安静、敏感、不打扰别人、允许一切慢慢来',
    catchphrase: '“雨停了，我们再慢慢出发。”',
    visualAnchor: '半透明果冻水母帽 + 银灰蓝波波头 + 苔藓纸船玻璃瓶',
    accentColor: '#4E82C4',
    stickerAsset: require('../../assets/stickers/ip_shuidi.png'),
    seriesCode: 'SEASONAL',
  },
];

export interface EventCategoryFilterOption {
  key: 'all' | EventCategoryId;
  label: string;
}

export const EVENT_CATEGORY_FILTERS: EventCategoryFilterOption[] = [
  { key: 'all', label: '全部类型' },
  { key: 'food', label: '饮食' },
  { key: 'travel', label: '出行' },
  { key: 'night', label: '夜行' },
  { key: 'emotion', label: '情绪' },
  { key: 'self', label: '自我' },
  { key: 'social', label: '社交' },
];

export function cardMatchesEventCategory(
  card: CardDefinition,
  categoryKey: 'all' | EventCategoryId
): boolean {
  if (categoryKey === 'all') return true;
  return card.eventCategory === categoryKey;
}

export function getIpProfile(ipId?: IpCharacterId): IpCharacterProfile | undefined {
  if (!ipId || ipId === 'none') return undefined;
  return IP_PROFILES.find((p) => p.id === ipId);
}

export function getIpDisplayName(ipId?: IpCharacterId): string {
  const found = getIpProfile(ipId);
  return found ? found.name : '静物与风景';
}
