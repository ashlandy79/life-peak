import type {
  LifeSealCardMeta,
  OpticalMaskType,
  RimColorType,
  StructureLightMode,
  TagIconType,
  TcgHoloParameters,
} from './types';

export type ProductionStatus =
  | 'DRAFT'
  | 'PROCESSING'
  | 'READY_FOR_REVIEW'
  | 'READY_FOR_EXPORT'
  | 'ARCHIVED';

export type EditorialStatus = 'draft' | 'review' | 'approved' | 'deprecated';

export type AssetType =
  | 'SOURCE_IMAGE'
  | 'BACKGROUND'
  | 'SUBJECT'
  | 'FOREGROUND_OCCLUDER'
  | 'FOREGROUND_ACCENT'
  | 'FRAME'
  | 'FRAME_BACK'
  | 'FRAME_FRONT'
  | 'CARD_BACK'
  | 'PACK_FRONT'
  | 'PACK_BACK'
  | 'PACK_OPENED'
  | 'PACK_LAYER'
  | 'PREVIEW'
  | 'OTHER';

export interface AssetRecord {
  id: string;
  name: string;
  assetType: AssetType;
  mimeType: string;
  width: number;
  height: number;
  hasAlpha: boolean;
  fileSize: number;
  checksum?: string;
  version: number;
  sourceFileName?: string;
  createdAt: string;
  updatedAt: string;
  validationStatus: 'PENDING' | 'PASSED' | 'WARNING' | 'FAILED';
  validationMessages: string[];
  storageKey: string;
  url: string;
}

export type TaskDifficulty = 'LIGHT' | 'NORMAL' | 'BOLD';
export type LocationType = 'ANY' | 'INDOOR' | 'OUTDOOR' | 'ONLINE';
export type BudgetLevel = 'FREE' | 'LOW' | 'MEDIUM';
export type SocialIntensity = 'NONE' | 'LIGHT' | 'BOLD';
export type RecordOption = 'TEXT' | 'IMAGE';
export type DefaultRecordVisibility = 'PRIVATE' | 'PUBLIC';

export interface TaskContent {
  title: string;
  description: string;
  steps: string[];
  completionCriteria: string;
  estimatedMinutes: number;
  difficulty: TaskDifficulty;
  locationType: LocationType;
  budgetLevel: BudgetLevel;
  socialIntensity: SocialIntensity;
  safetyNotes?: string;
  alternatives?: string[];
  fallbackPlan?: string;
  completionTitle: string;
  completionMessage: string;
  /** V2.1 网感补刀副标题（搞怪或真诚，绝不说教） */
  roastSubtitle?: string;
  /** V2.1 完成后 IP 专属情绪回响（取代 XP 结算） */
  completionEcho?: string;
  blessingTexts?: string[];
  recordPrompt?: string;
  recordOptions?: RecordOption[];
  recordRequired: boolean;
  allowCollectWithoutRecord: boolean;
  defaultRecordVisibility?: DefaultRecordVisibility;
  requiresPurchase: boolean;
  requiresStrangerInteraction: boolean;
}

export interface CardVisualConfig {
  canvasWidth: number;   // 默认母版 1200
  canvasHeight: number;  // 默认母版 1600
  aspectRatio: string;   // '3:4'
  sourceImageAssetId: string | null;
  backgroundAssetId: string | null;
  midgroundAssetId?: string | null;
  subjectAssetId: string | null;
  foregroundOccluderAssetId: string | null;
  foregroundAccentAssetId: string | null;
  model3dUrl?: string | null;
  dioramaBaseUrl?: string | null;
  frameAssetSnapshotId: string | null;
  stylePresetId: string | null;
  compositePreviewAssetId: string | null;
  thumbnailAssetId: string | null;
  cardBackTemplateId: string | null;
  /** 仅保存相对于卡片模板的手工微调差异，保证母版参数可热继承 */
  renderOverrides?: Partial<TcgHoloParameters>;
  renderConfig: {
    tcgParameters: TcgHoloParameters;
    lifeSealMeta: LifeSealCardMeta;
    rimColor: RimColorType;
  };
}

export interface CardProductionSpec {
  tierLevel?: string;              // 如 'L3'
  tierNameZh?: string;             // 如 '稀有'
  characterId?: string;            // 如 'molo' | 'yunmeng' | 'lanmei' | 'shuidi'
  characterName?: string;          // 如 '蘑乐'
  characterMbti?: string;          // 如 'ESFP'
  secondaryCharacterIds?: string[];
  secondaryCharacterNames?: string[];
  characterEventVariant?: string;  // 角色演绎说明
  compositionType?: string;        // 如 '居中立像'
  cameraAngle?: string;
  actionDesign?: string;
  subjectDesc?: string;
  backgroundDesc?: string;
  imagePrompt?: string;
  negativePrompt?: string;
  model3DPriority?: string;        // 如 'P0'
  model3DSpec?: string;            // 3D 场景/模型制作说明
  sourceImage?: string;            // CSV 原始图路径标识
  imageStatus?: string;            // 如 'needs_regeneration' | 'ready'
  promptVersion?: string;
}

export interface Scene3DTemplate {
  id: string;
  templateCode: string;            // 如 '3D-DESK-001'
  name: string;                    // 如 '冬夜书桌微缩台面'
  description?: string;
  dioramaPreset: 'custom_glb' | 'blueberry_terrace' | 'acrylic_holo' | 'voxel_ruins';
  dioramaBaseUrl?: string | null;  // 如 '/models/diorama-desk.glb'
  defaultModelUrl?: string | null; // 预览示例手办，如 '/models/blueberry.glb'
  backdropPreset: 'card_atmosphere' | 'vortex_blue' | 'nebula_violet' | 'studio_clean';
  lighting: {
    keyIntensity: number;
    rimIntensity: number;
    rimColor: string;
    fillIntensity: number;
    envIntensity: number;
    matteRoughness: number;
    autoGround: boolean;
    yOffset: number;
    autoRotate: boolean;
    idleFloat: boolean;
  };
  status: 'DRAFT' | 'READY' | 'ARCHIVED';
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type WeatherSuitability = 'sunny' | 'rainy' | 'cloudy' | 'snowy' | 'windy' | 'any';
export type TimeSlotTag = 'morning' | 'afternoon' | 'evening' | 'late_night' | 'any';
export type MoodTag = 'happy' | 'tired' | 'anxious' | 'bored' | 'curious' | 'calm' | 'any';
export type LocationTag = 'indoor' | 'outdoor' | 'commute' | 'cafe' | 'home' | 'any';

export interface CardContextMatch {
  weatherSuitability?: WeatherSuitability[];
  timeSlots?: TimeSlotTag[];
  moodTags?: MoodTag[];
  mbtiAffinity?: string[];
  locationType?: LocationTag[];
  hotTopicTag?: string;
  hotTopicSource?: string;
  imagePrompt?: string;
}

export interface CardDefinition {
  schemaVersion: '1.0.0';
  id: string;
  cardCode: string;          // 唯一编号，如 'LP-0001'
  internalName: string;      // 内部管理名称
  title: string;             // 展示名称
  subtitle?: string;
  description?: string;
  locale: string;            // 'zh-CN'
  seriesId: string | null;
  primaryCategoryId: string | null;
  tags: string[];
  characterIds: string[];
  frameTemplateId: string | null;
  /** 绑定的卡包模板 / 数字卡包 ID */
  packTemplateId?: string | null;
  /** 绑定的 3D 场景模板 ID（当卡片需要 3D 展示时生效） */
  scene3dTemplateId?: string | null;
  /** 单卡手动覆盖是否需要 3D（null/undefined 则跟随卡片模板等级规则） */
  requires3dOverride?: boolean | null;
  /** CSV 企划与生图/建模制作规范（用于详情勾选与批量生产追踪） */
  productionSpec?: CardProductionSpec;
  status: ProductionStatus;
  editorialStatus?: EditorialStatus;
  /** V2.1 二元版本：日常事件卡 vs 时节限定卡（去等级化） */
  editionType?: 'daily' | 'seasonal';
  eventCategory?: 'food' | 'travel' | 'night' | 'emotion' | 'self' | 'social';
  seasonalLabel?: string;
  assetVersion?: number;
  version: number;
  contextMatch?: CardContextMatch;
  task: TaskContent;
  visual: CardVisualConfig;
  albumLabel?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type FrameMode = 'PROGRAMMATIC' | 'OVERLAY_FRONT' | 'SPLIT_BACK_FRONT';

export interface SafeAreaRect {
  x: number;      // 0..1 归一化坐标
  y: number;
  width: number;
  height: number;
}

export interface TagLibraryItem {
  id: string;
  label: string;
  icon: TagIconType;
  defaultStars: number;
}

export interface BorderLayerConfig {
  mode: 'COLOR' | 'IMAGE';           // 颜色模式 vs 上传切片
  color: string;                     // RGBA 或 Hex 颜色，例如 'rgba(103, 232, 249, 0.9)'
  imageAssetUrl?: string | null;     // 上传的自定义图片切片 (透明PNG)
  thickness: number;                 // 边框粗细 (外边框 2~40px, 内边框 1~24px)
  radius: number;                    // 圆角半径 (外边框 12~64px, 内边框 8~48px)
  offset: number;                    // 外边距 / 内缩间距 (外边框 padding 0~40px, 内边框 offset 4~48px)
  glowStrength: number;              // 辉光强度 / 模糊半径 (0~50px)
}

export interface CardTemplate {
  id: string;
  templateCode: string;      // 如 'TPL-001'
  frameCode?: string;        // 兼容旧字段
  name: string;              // 如 '稀有·冰川珍珠蓝'
  description?: string;
  rarityTier: string;        // 'common' | 'advanced' | 'rare' 或自定义等级
  rarityBadge: string;       // 如 '普通' | '高级' | '稀有' | '典藏'
  /** 该等级卡片模板默认是否需要进入 3D 模板配置环节 */
  requires3dModel?: boolean;
  /** 级联默认推荐卡包模板 ID */
  defaultPackTemplateId?: string | null;
  /** 级联默认推荐 3D 场景模板 ID */
  defaultScene3dTemplateId?: string | null;
  
  // 双层边框独立配置
  outerBorder?: BorderLayerConfig;
  innerBorder?: BorderLayerConfig;

  // 边框渲染模式与贴图
  frameMode: FrameMode;
  frameAssetId?: string | null;
  frameAssetUrl?: string | null;
  frameBackAssetId?: string | null;
  frameFrontAssetId?: string | null;
  
  // 自定义画图式程序化边框色盘
  borderCustomColor: string; // 边框主色 HEX，如 '#67e8f9'
  borderSecondaryColor?: string; // 边框辅色 HEX
  rimColor: RimColorType;    // 辉光基调：pearl-blue, gold, silver, purple, rainbow, custom
  
  // 光学蒙版与光效配置
  opticalMask: OpticalMaskType; // 'holo-rainbow' | 'frosted-seal' | 'sunbeam' 等
  structureLightMode: StructureLightMode; // 'subtle-sun' | 'tyndall-gold' | 'holo-rainbow'
  renderParameters: TcgHoloParameters;
  
  canvasWidth: number;       // 1200
  canvasHeight: number;      // 1600
  aspectRatio: string;       // '3:4'
  safeArea: SafeAreaRect;
  previewAssetId?: string | null;
  version: number;
  status: 'DRAFT' | 'READY' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
}

// 兼容别名
export type FrameTemplate = CardTemplate;

export interface DigitalPackDefinition {
  schemaVersion: '1.0.0';
  id: string;
  packCode: string;          // 如 'LPP-0001'
  internalName: string;
  title: string;
  subtitle?: string;
  description?: string;
  locale: string;
  packType: 'DIGITAL_PACK';
  seriesId: string | null;
  tags: string[];
  stylePresetId: string | null;
  canvasWidth: number;       // 可独立设置
  canvasHeight: number;
  aspectRatio: string;
  linkedCardIds: string[];   // 关联卡片（仅用于编排展示，无概率/权重）
  packBaseAssetId: string | null;
  packFrontArtworkAssetId: string | null;
  packLogoAssetId: string | null;
  packSealAssetId: string | null;
  packAccentAssetIds: string[];
  packBackArtworkAssetId: string | null;
  packOpenedAssetId: string | null;
  frontCompositeAssetId: string | null;
  backCompositeAssetId: string | null;
  openedPreviewAssetId: string | null;
  thumbnailAssetId: string | null;
  status: ProductionStatus;
  version: number;
  renderConfig?: Record<string, any>;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentSeries {
  id: string;
  code: string;
  name: string;
  description?: string;
  color?: string;
}

export interface ContentCategory {
  id: string;
  code: string;
  name: string;
  icon?: string;
  color?: string;
}

export interface IpCharacter {
  id: string;
  name: string;
  avatarUrl?: string;
  description?: string;
}

export type WorkbenchTab = 'card-templates' | 'pack-templates' | 'scene3d-templates';

export type StudioView =
  | 'dashboard'
  | 'cards'
  | 'card-editor'
  | 'batch'
  | 'workbench'
  | 'packs'
  | 'pack-editor'
  | 'templates'
  | 'models'
  | 'showcase';
