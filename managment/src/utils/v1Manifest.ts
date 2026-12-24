import type { CardDefinition } from '../core/lifepackTypes';

export interface V1ManifestLayerSpec {
  src: string;
  zIndex: number;
  parallax: number;
}

export interface V1CardManifest {
  cardId: string;
  cardCode: string;
  assetVersion: number;
  editorialStatus: 'draft' | 'review' | 'approved' | 'deprecated';
  canvas: {
    width: number;
    height: number;
    aspectRatio: '3:4';
  };
  renderMode: '2d-layered' | 'static-fallback';
  layers: {
    background: V1ManifestLayerSpec | null;
    midground: V1ManifestLayerSpec | null;
    subject: V1ManifestLayerSpec | null;
    foreground: V1ManifestLayerSpec | null;
  };
  fallback: {
    staticImage: string;
    thumbnail: string;
  };
  cardBack: {
    template: string;
  };
  meta: {
    title: string;
    tier: string;
    editionType?: 'daily' | 'seasonal';
    eventCategory?: string;
    seasonalLabel?: string;
    characterIds: string[];
    primaryCategoryId: string | null;
    tags: string[];
  };
  content: {
    taskText: string;
    roastSubtitle?: string;
    completionEcho?: string;
    description: string;
    estimatedMinutes: number;
    locationType: string;
    budgetLevel: string;
    socialIntensity: string;
    safetyNotes: string;
    alternatives: string[];
  };
}

export interface V1CatalogManifest {
  schemaVersion: '1.0.0';
  catalogId: string;
  generatedAt: string;
  totalCards: number;
  cards: V1CardManifest[];
}

function resolveLayerPath(
  card: CardDefinition,
  assetIdOrUrl: string | null | undefined,
  defaultSuffix: string
): string | null {
  if (assetIdOrUrl && typeof assetIdOrUrl === 'string' && assetIdOrUrl.trim()) {
    return assetIdOrUrl.trim();
  }
  const code = (card.cardCode || card.id || 'LP-0000').toLowerCase();
  return defaultSuffix ? `assets/cards/${card.cardCode}/${code}__${defaultSuffix}` : null;
}

export function buildV1CardManifest(card: CardDefinition): V1CardManifest {
  const renderCfg: any = card.visual?.renderConfig || {};
  const bgSrc = resolveLayerPath(
    card,
    renderCfg.backgroundUrl || card.visual?.backgroundAssetId,
    'background.jpg'
  );
  const midRaw = renderCfg.midgroundUrl || card.visual?.midgroundAssetId || null;
  const subSrc = resolveLayerPath(
    card,
    renderCfg.subjectUrl || card.visual?.subjectAssetId,
    'subject.png'
  );
  const fgRaw =
    renderCfg.structureUrl || card.visual?.foregroundOccluderAssetId || null;
  const staticSrc =
    resolveLayerPath(
      card,
      renderCfg.thumbnailUrl ||
        card.visual?.compositePreviewAssetId ||
        card.visual?.sourceImageAssetId,
      'source.jpg'
    ) || '';

  const hasLayers = Boolean(bgSrc && subSrc);
  const editorialStatus =
    card.editorialStatus ||
    (card.status === 'ARCHIVED'
      ? 'deprecated'
      : card.status === 'READY_FOR_EXPORT'
      ? 'approved'
      : card.status === 'READY_FOR_REVIEW'
      ? 'review'
      : 'draft');

  return {
    cardId: card.id,
    cardCode: card.cardCode,
    assetVersion: card.assetVersion || card.version || 1,
    editorialStatus,
    canvas: {
      width: 1080,
      height: 1440,
      aspectRatio: '3:4',
    },
    renderMode: hasLayers ? '2d-layered' : 'static-fallback',
    layers: {
      background: bgSrc ? { src: bgSrc, zIndex: 0, parallax: 0.15 } : null,
      midground: midRaw ? { src: String(midRaw), zIndex: 1, parallax: 0.35 } : null,
      subject: subSrc ? { src: subSrc, zIndex: 2, parallax: 0.65 } : null,
      foreground: fgRaw ? { src: String(fgRaw), zIndex: 3, parallax: 0.8 } : null,
    },
    fallback: {
      staticImage: staticSrc,
      thumbnail: staticSrc,
    },
    cardBack: {
      template: card.visual?.cardBackTemplateId || 'warm-paper-v1',
    },
    meta: {
      title: card.title,
      tier: card.visual?.renderConfig?.lifeSealMeta?.tier || 'common',
      editionType: card.editionType || 'daily',
      eventCategory: card.eventCategory,
      seasonalLabel: card.seasonalLabel,
      characterIds: Array.isArray(card.characterIds) ? card.characterIds : [],
      primaryCategoryId: card.primaryCategoryId,
      tags: Array.isArray(card.tags) ? card.tags : [],
    },
    content: {
      taskText: card.task?.title || card.title,
      roastSubtitle: card.task?.roastSubtitle || card.subtitle || '',
      completionEcho: card.task?.completionEcho || card.task?.completionMessage || '',
      description: card.task?.description || card.description || '',
      estimatedMinutes: card.task?.estimatedMinutes || 15,
      locationType: card.task?.locationType || 'ANY',
      budgetLevel: card.task?.budgetLevel || 'FREE',
      socialIntensity: card.task?.socialIntensity || 'NONE',
      safetyNotes: card.task?.safetyNotes || '',
      alternatives: Array.isArray(card.task?.alternatives)
        ? card.task.alternatives
        : card.task?.fallbackPlan
        ? [card.task.fallbackPlan]
        : [],
    },
  };
}

export function buildV1CatalogManifest(
  cards: CardDefinition[],
  catalogId: string = 'lifepack-v1-catalog'
): V1CatalogManifest {
  return {
    schemaVersion: '1.0.0',
    catalogId,
    generatedAt: new Date().toISOString(),
    totalCards: cards.length,
    cards: cards.map(buildV1CardManifest),
  };
}
