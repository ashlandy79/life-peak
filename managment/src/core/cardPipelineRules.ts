import type {
  CardDefinition,
  CardTemplate,
  DigitalPackDefinition,
  Scene3DTemplate,
} from './lifepackTypes';
import type { TcgHoloParameters } from './types';
import { DEFAULT_TCG_PARAMETERS } from './parameters';
import { DEFAULT_FIGURE_STUDIO_PARAMS, type FigureStudioParams } from './figureDioramaRenderer';

export function resolveCardTemplate(
  card: CardDefinition | null,
  templates: CardTemplate[]
): CardTemplate | null {
  if (!card) return null;
  return templates.find((t) => t.id === card.frameTemplateId) || null;
}

export function resolveCardPack(
  card: CardDefinition | null,
  packs: DigitalPackDefinition[]
): DigitalPackDefinition | null {
  if (!card) return null;
  if (card.packTemplateId) {
    const byId = packs.find((p) => p.id === card.packTemplateId);
    if (byId) return byId;
  }
  return packs.find((p) => p.linkedCardIds?.includes(card.id)) || null;
}

export function resolveCardScene3d(
  card: CardDefinition | null,
  scene3dTemplates: Scene3DTemplate[],
  templates: CardTemplate[]
): Scene3DTemplate | null {
  if (!card) return null;
  if (card.scene3dTemplateId) {
    const direct = scene3dTemplates.find((s) => s.id === card.scene3dTemplateId);
    if (direct) return direct;
  }
  const cardTpl = resolveCardTemplate(card, templates);
  if (cardTpl?.defaultScene3dTemplateId) {
    const fallback = scene3dTemplates.find((s) => s.id === cardTpl.defaultScene3dTemplateId);
    if (fallback) return fallback;
  }
  return scene3dTemplates[0] || null;
}

/**
 * 统一判定一张卡片是否需要进入 3D 模板配置环节：
 * 1. 若单卡设置了 requires3dOverride (true/false)，优先遵循单卡覆盖；
 * 2. 否则遵循绑定的卡片模板上的 requires3dModel 配置；
 * 3. 若未显式配置，默认 rare / epic / legendary / secret 等级需要 3D，common / advanced 免 3D。
 */
export function doesCardRequire3d(
  card: CardDefinition | null,
  templates: CardTemplate[]
): boolean {
  if (!card) return false;
  if (typeof card.requires3dOverride === 'boolean') {
    return card.requires3dOverride;
  }
  const tpl = resolveCardTemplate(card, templates);
  if (typeof tpl?.requires3dModel === 'boolean') {
    return tpl.requires3dModel;
  }
  const tier = (
    tpl?.rarityTier ||
    card.visual?.renderConfig?.lifeSealMeta?.tier ||
    'common'
  ).toLowerCase();
  return tier === 'rare' || tier === 'epic' || tier === 'legendary' || tier === 'secret';
}

/**
 * 模板母版继承 + 单卡局部覆写合并：
 * 修改卡片模板后，所有未单独覆写该字段的卡片自动继承最新光效参数。
 */
export function resolveCardTcgParameters(
  card: CardDefinition | null,
  template: CardTemplate | null
): TcgHoloParameters {
  const tplBase: Partial<TcgHoloParameters> = template
    ? {
        ...(template.renderParameters || {}),
        rimColor: template.rimColor,
        opticalMask: template.opticalMask,
        structureLightMode: template.structureLightMode,
      }
    : {};
  const cardSaved: Partial<TcgHoloParameters> = card?.visual?.renderConfig?.tcgParameters || {};
  const overrides = card?.visual?.renderOverrides || {};
  return {
    ...DEFAULT_TCG_PARAMETERS,
    ...cardSaved,
    ...tplBase,
    ...(typeof cardSaved.midgroundDepth === 'number'
      ? { midgroundDepth: cardSaved.midgroundDepth }
      : {}),
    ...overrides,
  };
}

/**
 * 将 3D 场景模板与单卡专属背景/台面合成为最终 FigureStudioParams
 */
export function resolveFigureStudioParams(
  card: CardDefinition | null,
  scene3d: Scene3DTemplate | null,
  resolvedBgUrl?: string | null
): FigureStudioParams {
  const baseUrl =
    card?.visual?.dioramaBaseUrl ||
    scene3d?.dioramaBaseUrl ||
    DEFAULT_FIGURE_STUDIO_PARAMS.dioramaBaseUrl;
  const dioramaPreset =
    card?.visual?.dioramaBaseUrl
      ? 'custom_glb'
      : scene3d?.dioramaPreset || DEFAULT_FIGURE_STUDIO_PARAMS.dioramaPreset;

  return {
    ...DEFAULT_FIGURE_STUDIO_PARAMS,
    ...(scene3d?.lighting || {}),
    dioramaPreset,
    dioramaBaseUrl: baseUrl,
    backdropPreset: scene3d?.backdropPreset || DEFAULT_FIGURE_STUDIO_PARAMS.backdropPreset,
    backdropImageUrl: resolvedBgUrl || card?.visual?.backgroundAssetId || DEFAULT_FIGURE_STUDIO_PARAMS.backdropImageUrl,
  };
}

export interface CardChecklistItem {
  key: string;
  group: 'copy' | 'templates' | 'layers' | 'model3d';
  label: string;
  done: boolean;
  optional?: boolean;
  skipped?: boolean;
  detail: string;
  expectedDropPath?: string;
}

export interface CardPipelineSummary {
  cardTemplateReady: boolean;
  cardLayersReady: boolean;
  hasMidground: boolean;
  packTemplateReady: boolean;
  requires3d: boolean;
  scene3dTemplateReady: boolean;
  model3dAssetReady: boolean;
  step3Ready: boolean;
  allReady: boolean;
  completedChecks: number;
  totalRequiredChecks: number;
  checklist: CardChecklistItem[];
}

export function computeCardPipelineSummary(
  card: CardDefinition | null,
  templates: CardTemplate[],
  packs: DigitalPackDefinition[],
  scene3dTemplates: Scene3DTemplate[]
): CardPipelineSummary {
  if (!card) {
    return {
      cardTemplateReady: false,
      cardLayersReady: false,
      hasMidground: false,
      packTemplateReady: false,
      requires3d: false,
      scene3dTemplateReady: false,
      model3dAssetReady: false,
      step3Ready: false,
      allReady: false,
      completedChecks: 0,
      totalRequiredChecks: 0,
      checklist: [],
    };
  }

  const codeLower = card.cardCode.toLowerCase();
  const cardTpl = resolveCardTemplate(card, templates);
  const packTpl = resolveCardPack(card, packs);
  const requires3d = doesCardRequire3d(card, templates);
  const scene3dTpl = resolveCardScene3d(card, scene3dTemplates, templates);

  const copyReady = Boolean(card.title?.trim() && card.task?.title?.trim());
  const cardTemplateReady = Boolean(cardTpl);
  const packTemplateReady = Boolean(packTpl);
  const hasBg = Boolean(card.visual?.backgroundAssetId);
  const hasMidground = Boolean(
    card.visual?.midgroundAssetId || card.visual?.foregroundAccentAssetId
  );
  const hasSubj = Boolean(card.visual?.subjectAssetId);
  const hasPreview = Boolean(
    card.visual?.compositePreviewAssetId || card.visual?.thumbnailAssetId
  );
  const cardLayersReady = hasBg && hasSubj && copyReady;

  const scene3dTemplateReady = Boolean(
    card.scene3dTemplateId && scene3dTemplates.some((s) => s.id === card.scene3dTemplateId)
  );
  const model3dAssetReady = Boolean(card.visual?.model3dUrl);
  const hasDiorama = Boolean(card.visual?.dioramaBaseUrl || scene3dTpl?.dioramaBaseUrl || scene3dTpl);
  const step3Ready = !requires3d || (Boolean(scene3dTpl) && model3dAssetReady);

  const checklist: CardChecklistItem[] = [
    {
      key: 'copy',
      group: 'copy',
      label: '文案与奇遇任务企划',
      done: copyReady,
      detail: copyReady
        ? `${card.task.title}${card.productionSpec?.characterName ? ` · 角色：${card.productionSpec.characterName}` : ''}`
        : '尚未填写任务核心文案',
    },
    {
      key: 'card-template',
      group: 'templates',
      label: '01 套用卡片模板（等级 / 边框 / 光学）',
      done: cardTemplateReady,
      detail: cardTpl
        ? `${cardTpl.name}（${cardTpl.rarityBadge || cardTpl.rarityTier}）`
        : '未绑定卡片模板',
    },
    {
      key: 'pack-template',
      group: 'templates',
      label: '02 套用卡包模板（包装外观与撕包）',
      done: packTemplateReady,
      detail: packTpl ? `${packTpl.packCode} · ${packTpl.title}` : '未绑定卡包模板',
    },
    {
      key: 'layer-bg',
      group: 'layers',
      label: 'L0 背景层图片 (1200×1600)',
      done: hasBg,
      detail: hasBg ? String(card.visual.backgroundAssetId) : '待投放纯净无角色背景图',
      expectedDropPath: `public/cards/${codeLower}/background.png`,
    },
    {
      key: 'layer-subject',
      group: 'layers',
      label: 'L2 透明主体前景层 (Alpha PNG)',
      done: hasSubj,
      detail: hasSubj ? String(card.visual.subjectAssetId) : '待投放透明抠图角色前景',
      expectedDropPath: `public/cards/${codeLower}/subject.png`,
    },
    {
      key: 'layer-midground',
      group: 'layers',
      label: 'L1 悬浮中景层（可选视差增强）',
      done: hasMidground,
      optional: true,
      detail: hasMidground
        ? String(card.visual.midgroundAssetId || card.visual.foregroundAccentAssetId)
        : '可选：放置于人物与背景之间增强景深',
      expectedDropPath: `public/cards/${codeLower}/midground.png`,
    },
    {
      key: 'layer-preview',
      group: 'layers',
      label: '成品缩略预览图（可选）',
      done: hasPreview,
      optional: true,
      detail: hasPreview
        ? String(card.visual.compositePreviewAssetId || card.visual.thumbnailAssetId)
        : '可选：投放后在资产库表格直接展示封面',
      expectedDropPath: `public/cards/${codeLower}/composite_preview.png`,
    },
    {
      key: 'scene3d-template',
      group: 'model3d',
      label: '03 套用 3D 场景台面模板',
      done: !requires3d || hasDiorama,
      skipped: !requires3d,
      detail: !requires3d
        ? '当前等级默认免 3D（已自动跳过）'
        : card.visual?.dioramaBaseUrl
        ? `${scene3dTpl?.name || '自定义台面'}（${card.visual.dioramaBaseUrl}）`
        : scene3dTpl
        ? `复用模板：${scene3dTpl.name}`
        : '请选择 3D 台面模板',
      expectedDropPath: requires3d ? `public/cards/${codeLower}/diorama.glb（可选，留空复用模板台面）` : undefined,
    },
    {
      key: 'model3d-glb',
      group: 'model3d',
      label: '03 角色/事件 3D 手办模型 (.glb)',
      done: !requires3d || model3dAssetReady,
      skipped: !requires3d,
      detail: !requires3d
        ? '当前等级默认免 3D（已自动跳过）'
        : model3dAssetReady
        ? String(card.visual.model3dUrl)
        : `待投放专属 .glb 或公共角色模型 public/models/characters/${card.productionSpec?.characterId || 'character'}.glb`,
      expectedDropPath: requires3d ? `public/cards/${codeLower}/model.glb` : undefined,
    },
  ];

  const requiredItems = checklist.filter((i) => !i.optional && !i.skipped);
  const completedChecks = requiredItems.filter((i) => i.done).length;
  const totalRequiredChecks = requiredItems.length;
  const allReady = cardTemplateReady && cardLayersReady && packTemplateReady && step3Ready;

  return {
    cardTemplateReady,
    cardLayersReady,
    hasMidground,
    packTemplateReady,
    requires3d,
    scene3dTemplateReady,
    model3dAssetReady,
    step3Ready,
    allReady,
    completedChecks,
    totalRequiredChecks,
    checklist,
  };
}
