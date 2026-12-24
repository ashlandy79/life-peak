import { PackDefinition } from '../types/pack';

export const DAILY_PACK_ID = 'pack-daily-v2';

export const MOCK_PACKS: PackDefinition[] = [
  {
    id: DAILY_PACK_ID,
    seriesId: 'series-01-lanmei',
    title: 'LIFE PACK',
    subtitle: '每日一抽 · 一件生活小事',
    description: '每个自然日一次未知抽卡机会，内含 1 张全分层生活收藏卡。做好一件事就好。',
    sealedImage: require('../../assets/packs/pack_sealed_norm.png'),
    openedImage: require('../../assets/packs/pack_opened_norm.png'),
    stripImage: require('../../assets/packs/pack_strip_norm.png'),
    totalCards: 24,
    availableDraws: 1,
    dailyQuote: '做好一件事就好',
    tag: '每日一抽',
    openingMode: 'single',
    packType: 'daily',
  },
];
