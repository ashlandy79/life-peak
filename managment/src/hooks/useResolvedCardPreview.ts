import { useEffect, useState } from 'react';
import type { CardDefinition, CardTemplate } from '../core/lifepackTypes';
import type { TcgCardAssets, TcgHoloParameters } from '../core/types';
import { DEFAULT_LIFE_SEAL_META, DEFAULT_TCG_PARAMETERS } from '../core/parameters';
import { resolveCardTcgParameters, resolveCardTemplate } from '../core/cardPipelineRules';
import { generateSampleCardBundleAsync } from '../utils/sampleAssets';
import { renderLifeSealUiLayer } from '../utils/lifeSealUiRenderer';
import { createEmptyTransparentDataUrl } from '../utils/imageUtils';
import { api } from '../services/api';

const EMPTY_TRANSPARENT_PIXEL = createEmptyTransparentDataUrl(4, 4);

interface UseResolvedCardPreviewOptions {
  card: CardDefinition | null;
  templates: CardTemplate[];
  isSealed?: boolean;
}

export interface ResolvedCardPreviewResult {
  assets: TcgCardAssets | null;
  holoParams: TcgHoloParameters;
  boundTemplate: CardTemplate | null;
  backgroundUrl: string;
  loading: boolean;
}

/**
 * 统一的卡片 2.5D 预览资产解析 Hook：
 * 集中处理模板母版继承、Asset ID -> URL 解析、三层切片组装与动态 UI 贴图绘制，
 * 避免在多个视图中重复实现相同逻辑。
 */
export function useResolvedCardPreview({
  card,
  templates,
  isSealed = false,
}: UseResolvedCardPreviewOptions): ResolvedCardPreviewResult {
  const [assets, setAssets] = useState<TcgCardAssets | null>(null);
  const [holoParams, setHoloParams] = useState<TcgHoloParameters>(DEFAULT_TCG_PARAMETERS);
  const [backgroundUrl, setBackgroundUrl] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  const boundTemplate = resolveCardTemplate(card, templates) || templates[0] || null;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        const needsAssetLookup = (val?: string | null) =>
          Boolean(val && !val.startsWith('data:') && !val.startsWith('/') && !val.startsWith('http'));

        const shouldFetchAssetList = Boolean(
          card &&
            (needsAssetLookup(card.visual?.backgroundAssetId) ||
              needsAssetLookup(card.visual?.midgroundAssetId) ||
              needsAssetLookup(card.visual?.foregroundAccentAssetId) ||
              needsAssetLookup(card.visual?.subjectAssetId) ||
              needsAssetLookup(card.visual?.foregroundOccluderAssetId))
        );

        const [sample, assetList] = await Promise.all([
          generateSampleCardBundleAsync(),
          shouldFetchAssetList ? api.getAssets().catch(() => []) : Promise.resolve([]),
        ]);
        if (cancelled) return;

        const resolveUrl = (idOrUrl: string | null | undefined, fallback: string) => {
          if (!idOrUrl) return fallback;
          if (
            idOrUrl.startsWith('data:') ||
            idOrUrl.startsWith('/') ||
            idOrUrl.startsWith('http')
          ) {
            return idOrUrl;
          }
          return assetList.find((a) => a.id === idOrUrl)?.url || fallback;
        };

        if (!card) {
          const uiUrl = await renderLifeSealUiLayer(
            {
              ...DEFAULT_LIFE_SEAL_META,
              sectorState: isSealed ? 'sealed' : 'redeemed',
              showSealCrest: isSealed,
            },
            boundTemplate?.rimColor || 'pearl-blue',
            [1080, 1440],
            undefined,
            {
              outerBorder: boundTemplate?.outerBorder,
              innerBorder: boundTemplate?.innerBorder,
            }
          );
          if (cancelled) return;
          setBackgroundUrl(sample.backgroundUrl);
          setAssets({
            width: 1080,
            height: 1440,
            background: sample.backgroundUrl,
            character: sample.subjectUrl,
            ui: uiUrl || sample.uiUrl,
            structure: sample.structureUrl,
            back: sample.backUrl,
          });
          setHoloParams({
            ...(boundTemplate?.renderParameters || DEFAULT_TCG_PARAMETERS),
            isSealed,
            frostedBlur: isSealed ? 0.62 : 0.0,
          });
          return;
        }

        const cw = card.visual?.canvasWidth || 1200;
        const ch = card.visual?.canvasHeight || 1600;
        const bg = resolveUrl(card.visual?.backgroundAssetId, sample.backgroundUrl);
        const mid = resolveUrl(
          card.visual?.midgroundAssetId || card.visual?.foregroundAccentAssetId,
          ''
        );
        const sub = resolveUrl(card.visual?.subjectAssetId, sample.subjectUrl);
        const struct = resolveUrl(
          card.visual?.foregroundOccluderAssetId,
          card.visual?.subjectAssetId ? EMPTY_TRANSPARENT_PIXEL : sample.structureUrl
        );

        const mergedParams = resolveCardTcgParameters(card, boundTemplate);
        const rimColor = mergedParams.rimColor || boundTemplate?.rimColor || 'pearl-blue';

        const baseMeta = card.visual?.renderConfig?.lifeSealMeta || {
          ...DEFAULT_LIFE_SEAL_META,
          sealTitle: card.title,
          taskHeader: card.title,
          taskMainText: card.task?.title || card.subtitle || '',
          taskSubText: card.task?.completionCriteria || '',
          cardNumber: `#${card.cardCode.replace(/^LP-/i, '')}`,
        };

        const uiUrl = await renderLifeSealUiLayer(
          {
            ...baseMeta,
            sectorState: isSealed ? 'sealed' : 'redeemed',
            sectorCustomText: isSealed ? '已封印' : baseMeta.sectorCustomText || '已兑现',
            showSealCrest: isSealed,
          },
          rimColor,
          [cw, ch],
          undefined,
          {
            outerBorder: boundTemplate?.outerBorder,
            innerBorder: boundTemplate?.innerBorder,
          }
        );
        if (cancelled) return;

        setBackgroundUrl(bg);
        setAssets({
          width: cw,
          height: ch,
          background: bg,
          midground: mid || undefined,
          character: sub,
          ui: uiUrl || sample.uiUrl,
          structure: struct,
          back: sample.backUrl,
        });
        setHoloParams({
          ...mergedParams,
          rimColor,
          isSealed,
          frostedBlur: isSealed ? 0.62 : 0.0,
        });
      } catch (err) {
        console.warn('[useResolvedCardPreview] 解析卡面预览资产失败:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    card?.id,
    card?.updatedAt,
    card?.frameTemplateId,
    boundTemplate?.id,
    boundTemplate?.updatedAt,
    isSealed,
  ]);

  return {
    assets,
    holoParams,
    boundTemplate,
    backgroundUrl,
    loading,
  };
}
