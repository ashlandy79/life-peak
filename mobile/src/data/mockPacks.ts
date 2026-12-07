import { PackDefinition } from '../types/pack';

export const DAILY_PACK_ID = 'pack-series-01';
export const DESTINY_DRAFT_PACK_ID = 'pack-destiny-draft';

export const MOCK_PACKS: PackDefinition[] = [
  {
    id: DAILY_PACK_ID,
    seriesId: 'series-01',
    title: 'LIFE PACK 01',
    subtitle: '城市漫游 · 生活奇遇卡包',
    description: '内含 1 张生活奇遇任务卡与隐藏光效卡面。把微小的日常，拆封成独一无二的闪光收藏。',
    sealedImage: require('../../assets/packs/pack_sealed_norm.png'),
    openedImage: require('../../assets/packs/pack_opened_norm.png'),
    stripImage: require('../../assets/packs/pack_strip_norm.png'),
    totalCards: 48,
    unlockedCount: 8,
    availableDraws: 1,
    dailyQuote: '今天也会有好事发生吧',
    tag: '今日份生活卡包',
    openingMode: 'single',
    packType: 'daily',
  },
  {
    id: DESTINY_DRAFT_PACK_ID,
    seriesId: 'pack-series-01',
    title: '命运三选一 · 奇遇盲盒',
    subtitle: 'DESTINY DRAFT // 3 PICK 1',
    description: '一次拆出 3 张封印奇遇，仅挑选 1 张最心动的纳入今日奇遇单，其余 2 张化作星尘消散，零待办压力。',
    sealedImage: require('../../assets/packs/pack_sealed_norm.png'),
    openedImage: require('../../assets/packs/pack_opened_norm.png'),
    stripImage: require('../../assets/packs/pack_strip_norm.png'),
    totalCards: 16,
    unlockedCount: 0,
    availableDraws: 2,
    dailyQuote: '今天把决定权交给直觉，三张里只带走最顺眼的那张',
    tag: '命运 3 选 1 主题包',
    openingMode: 'draft-3-pick-1',
    packType: 'special_theme',
  },
];
