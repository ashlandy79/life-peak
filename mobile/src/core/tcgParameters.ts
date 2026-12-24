import {
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
  type CardDefinition,
} from '../types/card';
import type {
  CardAttributeCategory,
  CardRarityTier,
  LifeSealCardMeta,
  OpticalMaskType,
  RimColorType,
  StructureLightMode,
  TcgHoloParameters,
} from './tcgTypes';

export interface MaterialRenderProfile {
  rimColor: RimColorType;
  customRimColor: string;
  customBeamColor: string;
  useCustomColors: boolean;
  opticalMask: OpticalMaskType;
  structureLightMode: StructureLightMode;
  rimStrength: number;
  power: number;
  bloomIntensity: number;
  glareIntensity: number;
  beamIntensity: number;
  starIntensity: number;
}

/**
 * V2.1 物理材质光学配置：
 * 不再按等级区分强弱，而是根据「6 大事件类型材质」与「时节限定冷箔棱镜」匹配克制高级的物理反光。
 */
export function getCardMaterialRenderProfile(
  card?: Pick<CardDefinition, 'editionType' | 'eventCategory'> | null
): MaterialRenderProfile {
  if (card?.editionType === 'seasonal') {
    return {
      rimColor: 'pearl-blue',
      customRimColor: SEASONAL_MATERIAL_STYLE.bevelPrimary,
      customBeamColor: '#E0F2FE',
      useCustomColors: true,
      opticalMask: 'prism-dispersion',
      structureLightMode: 'holo-rainbow',
      rimStrength: 0.72,
      power: 0.92,
      bloomIntensity: 0.78,
      glareIntensity: 0.95,
      beamIntensity: 0.62,
      starIntensity: 0.68,
    };
  }

  const cat = card?.eventCategory || 'self';
  const style = EVENT_MATERIAL_STYLES[cat] || EVENT_MATERIAL_STYLES.self;

  switch (cat) {
    case 'food':
      return {
        rimColor: 'gold',
        customRimColor: style.bevelPrimary,
        customBeamColor: '#FEF3C7',
        useCustomColors: true,
        opticalMask: 'sunbeam',
        structureLightMode: 'tyndall-gold',
        rimStrength: 0.56,
        power: 0.76,
        bloomIntensity: 0.58,
        glareIntensity: 0.85,
        beamIntensity: 0.52,
        starIntensity: 0.32,
      };
    case 'travel':
      return {
        rimColor: 'silver',
        customRimColor: style.bevelSecondary,
        customBeamColor: '#E0F2FE',
        useCustomColors: true,
        opticalMask: 'etched-foil',
        structureLightMode: 'subtle-sun',
        rimStrength: 0.58,
        power: 0.74,
        bloomIntensity: 0.52,
        glareIntensity: 0.9,
        beamIntensity: 0.54,
        starIntensity: 0.28,
      };
    case 'night':
      return {
        rimColor: 'purple',
        customRimColor: style.bevelPrimary,
        customBeamColor: '#E0E7FF',
        useCustomColors: true,
        opticalMask: 'cosmic-stardust',
        structureLightMode: 'subtle-sun',
        rimStrength: 0.6,
        power: 0.8,
        bloomIntensity: 0.62,
        glareIntensity: 0.84,
        beamIntensity: 0.5,
        starIntensity: 0.45,
      };
    case 'emotion':
      return {
        rimColor: 'pearl-blue',
        customRimColor: style.bevelPrimary,
        customBeamColor: '#FAF5FF',
        useCustomColors: true,
        opticalMask: 'holo-rainbow',
        structureLightMode: 'subtle-sun',
        rimStrength: 0.58,
        power: 0.78,
        bloomIntensity: 0.56,
        glareIntensity: 0.88,
        beamIntensity: 0.5,
        starIntensity: 0.35,
      };
    case 'social':
      return {
        rimColor: 'gold',
        customRimColor: style.bevelPrimary,
        customBeamColor: '#FFE4E6',
        useCustomColors: true,
        opticalMask: 'etched-foil',
        structureLightMode: 'subtle-sun',
        rimStrength: 0.56,
        power: 0.76,
        bloomIntensity: 0.54,
        glareIntensity: 0.88,
        beamIntensity: 0.52,
        starIntensity: 0.3,
      };
    case 'self':
    default:
      return {
        rimColor: 'silver',
        customRimColor: style.bevelPrimary,
        customBeamColor: '#ECFDF5',
        useCustomColors: true,
        opticalMask: 'etched-foil',
        structureLightMode: 'subtle-sun',
        rimStrength: 0.52,
        power: 0.72,
        bloomIntensity: 0.48,
        glareIntensity: 0.82,
        beamIntensity: 0.48,
        starIntensity: 0.24,
      };
  }
}

export const ATTRIBUTE_CATEGORIES: {
  value: CardAttributeCategory;
  label: string;
  color: string;
}[] = [
  { value: 'food', label: '饮食', color: '#C67A32' },
  { value: 'travel', label: '出行', color: '#477699' },
  { value: 'night', label: '夜行', color: '#5B67B2' },
  { value: 'emotion', label: '情绪', color: '#8E6EB8' },
  { value: 'self', label: '自我', color: '#4F856B' },
  { value: 'social', label: '社交', color: '#C56453' },
];

export const DEFAULT_LIFE_SEAL_META: LifeSealCardMeta = {
  tier: 'common',
  editionType: 'daily',
  enableOverlay: true,
  badgeCategory: 'self',
  badgeCustomText: '自我',
  cardNumber: 'LP-0288',
  showSealCrest: true,
  sealTitle: 'LIFE PACK',
  taskHeader: 'SERIES 01',
  taskMainText: '人生复职日',
  taskSubText: '做好一件事就好',
  tags: [],
  sectorState: 'sealed',
  sectorCustomText: '待启封',
  rarityText: 'DAILY EDITION',
};

export const DEFAULT_TCG_PARAMETERS: TcgHoloParameters = {
  depth: 0.95,
  midgroundDepth: 1.0,
  contourBrightness: 0.16,
  power: 0.78,
  opticalMask: 'etched-foil',
  maskIntensity: 0.82,
  frostedBlur: 0.52,
  rimColor: 'silver',
  rimStrength: 0.56,
  structureLightMode: 'subtle-sun',
  starIntensity: 0.35,
  bloomIntensity: 0.55,
  glareIntensity: 0.86,
  bgZoom: 1.45,
  useExtractedStructure: true,
  customRimColor: '#94A3B8',
  customBeamColor: '#FFFFFF',
  useCustomColors: true,
  beamAngle: -18,
  beamWidth: 0.95,
  beamIntensity: 0.52,
  isSealed: true,
};

/** 保留兼容导出（避免历史组件导入报错） */
export const CARD_RARITY_TIERS: Record<
  CardRarityTier,
  {
    tier: CardRarityTier;
    rimColor: RimColorType;
    structureLightMode: StructureLightMode;
    defaultRarityText: string;
  }
> = {
  common: {
    tier: 'common',
    rimColor: 'silver',
    structureLightMode: 'subtle-sun',
    defaultRarityText: 'DAILY EDITION',
  },
  advanced: {
    tier: 'advanced',
    rimColor: 'gold',
    structureLightMode: 'tyndall-gold',
    defaultRarityText: 'DAILY EDITION',
  },
  rare: {
    tier: 'rare',
    rimColor: 'pearl-blue',
    structureLightMode: 'holo-rainbow',
    defaultRarityText: 'SEASONAL EDITION',
  },
};
