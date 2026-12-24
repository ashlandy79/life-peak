import type { EnergyLevelType, EventCategoryId } from './card';

/**
 * LIFE PACK V3.0 — 全局品牌情绪伙伴「灵 (Ling)」情绪体系
 * 灵感融合：无嘴发光眼星灵 × 邮票式情绪滑杆 × 情绪驱动桌面氛围与盲盒卡池
 */
export type LingMoodId = 'calm' | 'bright' | 'tired' | 'tender';
export type MoodIntensityLevel = 0 | 1 | 2; // 0: 轻柔 | 1: 平常 | 2: 强烈

export interface LingMoodState {
  moodId: LingMoodId;
  intensity: MoodIntensityLevel;
  date: string;
  updatedAt: string;
}

export interface LingMoodSpec {
  id: LingMoodId;
  label: string;
  shortLabel: string;
  questionWord: string;
  poolName: string;
  poolHint: string;
  whisperByIntensity: [string, string, string];
  /** 邮票色卡主色（用于扁平情绪角色视觉语言） */
  stampColor: string;
  stampSurfaceTint: string;
  accentHex: string;
  eyeGlowHex: string;
  /** 桌面背景过渡色（日间 3 档随强度略加深 / 夜间） */
  desktopLightBg: [string, string, string];
  desktopDarkBg: [string, string, string];
  /** 匹配盲盒池规则（温和筛选池子，不破坏每日一抽未知性） */
  poolCategories: EventCategoryId[];
  preferLowEnergy?: boolean;
}

export const INTENSITY_LABELS: [string, string, string] = ['轻柔', '平常', '强烈'];

export const LING_MOOD_SPECS: Record<LingMoodId, LingMoodSpec> = {
  calm: {
    id: 'calm',
    label: '平静放空',
    shortLabel: '平静',
    questionWord: '平静',
    poolName: '日常微光与漫游池',
    poolHint: '适合慢悠悠晃一圈、捕捉角落小确幸',
    whisperByIntensity: [
      '今天风很轻，挑一件不费力的小事刚刚好。',
      '安安静静待着也很好，灵替你准备了慢节奏卡包。',
      '像湖面一样平稳的一天，来拆一份纯粹的未知吧。',
    ],
    stampColor: '#D6CFC2',
    stampSurfaceTint: '#F4F0E8',
    accentHex: '#B38544',
    eyeGlowHex: '#FFF6D6',
    desktopLightBg: ['#F6F4F0', '#F1EDE5', '#EAE4D8'],
    desktopDarkBg: ['#11131B', '#151926', '#191E2D'],
    poolCategories: ['self', 'travel', 'night'],
  },
  bright: {
    id: 'bright',
    label: '元气想玩',
    shortLabel: '元气',
    questionWord: '开心',
    poolName: '烟火味蕾与火花池',
    poolHint: '适合去探一杯好喝的、和世界轻轻碰个杯',
    whisperByIntensity: [
      '心里冒出一点小雀跃，适合去街角转转。',
      '眼里有光的时候，最适合去外面碰碰运气！',
      '满格电量！今天抽一包最鲜活的烟火奇遇吧！',
    ],
    stampColor: '#F5C443',
    stampSurfaceTint: '#FEF7DF',
    accentHex: '#C98016',
    eyeGlowHex: '#FFFBEB',
    desktopLightBg: ['#FBF7EC', '#F9F0D8', '#F6E8C2'],
    desktopDarkBg: ['#17130C', '#20190E', '#291F10'],
    poolCategories: ['food', 'social', 'travel'],
  },
  tired: {
    id: 'tired',
    label: '低电疲惫',
    shortLabel: '疲惫',
    questionWord: '疲惫',
    poolName: '低电量慢事治愈池',
    poolHint: '优先抽取室内/低耗能、零负担即可完成的小事',
    whisperByIntensity: [
      '有点累了的话，今天把步子放慢一半就好。',
      '电量不多也没关系，灵只给你抽最轻盈的治愈卡。',
      '彻底没电啦——今天就做一件原地也能完成的小事。',
    ],
    stampColor: '#B5A1DF',
    stampSurfaceTint: '#F1ECFB',
    accentHex: '#7D67B5',
    eyeGlowHex: '#F3E8FF',
    desktopLightBg: ['#F4F1FA', '#ECE6F7', '#E3DAF3'],
    desktopDarkBg: ['#13101E', '#191529', '#211B36'],
    poolCategories: ['self', 'emotion', 'night'],
    preferLowEnergy: true,
  },
  tender: {
    id: 'tender',
    label: '有点委屈',
    shortLabel: '有点闷',
    questionWord: '难过',
    poolName: '情绪安抚与独处池',
    poolHint: '温柔接住今天的情绪，不需要应付任何人',
    whisperByIntensity: [
      '心里蒙了一点小雾，不用急着好起来。',
      '不想说话也没关系，灵在这儿静静陪着你。',
      '委屈可以放心流出来，今晚只做一件哄自己开心的小事。',
    ],
    stampColor: '#5BA3EC',
    stampSurfaceTint: '#E9F4FE',
    accentHex: '#3A79BD',
    eyeGlowHex: '#E0F2FE',
    desktopLightBg: ['#EFF5FC', '#E4EFFA', '#D7E8F8'],
    desktopDarkBg: ['#0D1522', '#111E31', '#152740'],
    poolCategories: ['emotion', 'self', 'night'],
    preferLowEnergy: true,
  },
};

export const LING_MOOD_ORDER: LingMoodId[] = ['calm', 'bright', 'tired', 'tender'];

export function getLingMoodSpec(moodId?: string | null): LingMoodSpec {
  if (moodId && moodId in LING_MOOD_SPECS) {
    return LING_MOOD_SPECS[moodId as LingMoodId];
  }
  return LING_MOOD_SPECS.calm;
}

export function cardMatchesMoodPool(
  card: { eventCategory: EventCategoryId; energyLevel?: EnergyLevelType },
  moodId: LingMoodId,
  intensity: MoodIntensityLevel
): boolean {
  const spec = getLingMoodSpec(moodId);
  const catHit = spec.poolCategories.includes(card.eventCategory);
  if (!catHit) return false;
  // 当疲惫或委屈达到「强烈」时，进一步倾向低能耗小事
  if (spec.preferLowEnergy && intensity === 2 && card.energyLevel === 'high') {
    return false;
  }
  return true;
}
