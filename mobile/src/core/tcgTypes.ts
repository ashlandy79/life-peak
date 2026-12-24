import type { CardEditionType, EventCategoryId } from '../types/card';

export type RimColorType = 'pearl-blue' | 'rainbow' | 'gold' | 'purple' | 'silver';

export type OpticalMaskType =
  | 'frosted-seal'
  | 'holo-rainbow'
  | 'sunbeam'
  | 'prism-dispersion'
  | 'cosmic-stardust'
  | 'etched-foil';

export type CardAttributeCategory = EventCategoryId;

export type TagIconType =
  | 'door'
  | 'social'
  | 'absurd'
  | 'food'
  | 'travel'
  | 'night'
  | 'self'
  | 'emotion'
  | 'sparkle'
  | 'lock';

export interface AttributePillTag {
  id: string;
  icon: TagIconType;
  label: string;
  stars: number;
}

export type SectorButtonState = 'sealed' | 'redeemed';

/** 保留内部着色器兼容类型（不再暴露任何等级/稀有度 UI 概念） */
export type CardRarityTier = 'common' | 'advanced' | 'rare';

export type StructureLightMode = 'subtle-sun' | 'tyndall-gold' | 'holo-rainbow';

export interface BorderLayerConfig {
  mode: 'COLOR' | 'IMAGE';
  color: string;
  imageAssetUrl?: string | null;
  thickness: number;
  radius: number;
  offset: number;
  glowStrength: number;
}

export interface LifeSealCardMeta {
  tier: CardRarityTier;
  editionType?: CardEditionType;
  seasonalLabel?: string;
  enableOverlay: boolean;
  badgeCategory: CardAttributeCategory;
  badgeCustomText: string;
  cardNumber: string;
  showSealCrest: boolean;
  sealTitle: string;
  taskHeader: string;
  taskMainText: string;
  taskSubText: string;
  tags: AttributePillTag[];
  sectorState: SectorButtonState;
  sectorCustomText: string;
  rarityText: string;
}

export interface TcgHoloParameters {
  depth: number;
  midgroundDepth?: number;
  contourBrightness: number;
  power: number;
  opticalMask: OpticalMaskType;
  maskIntensity: number;
  frostedBlur: number;
  rimColor: RimColorType;
  rimStrength: number;
  structureLightMode: StructureLightMode;
  starIntensity: number;
  bloomIntensity: number;
  glareIntensity: number;
  bgZoom: number;
  useExtractedStructure: boolean;
  customRimColor: string;
  customBeamColor: string;
  useCustomColors: boolean;
  beamAngle: number;
  beamWidth: number;
  beamIntensity: number;
  isSealed: boolean;
}

export type TcgPreset =
  | 'life-seal-default'
  | 'popout-max'
  | 'shadowbox'
  | 'sunbeam-unsealed'
  | 'neon-bloom'
  | 'custom';

export type TcgInspectionMode =
  | 'composite'
  | 'no-glow'
  | 'bloom-only'
  | 'structure-mask'
  | 'background-only'
  | 'character-only'
  | 'ui-only';

export interface TcgCardAssets {
  background: string;
  midground?: string;
  character: string;
  ui: string;
  structure: string;
  back: string;
  width: number;
  height: number;
}

export interface CardBackMemorySnapshot {
  photoUrl?: string;
  noteText?: string;
  locationText?: string;
  dateText?: string;
  personalSerialText?: string;
  editionLabel?: string;
}

export interface TcgCardHandle {
  setParameters(value: Partial<TcgHoloParameters>): void;
  getParameters(): TcgHoloParameters;
  setInspection(mode: TcgInspectionMode): void;
  flipCard(): void;
  setFlipped(flipped: boolean): void;
  isFlipped(): boolean;
  recenter(): void;
  setFreeDrag(enabled: boolean): void;
  enableGyroscope(): Promise<boolean>;
  disableGyroscope(): void;
  isGyroscopeEnabled(): boolean;
  exportPng(): Promise<Blob>;
  dispose(): void;
}
