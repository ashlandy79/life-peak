import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  ActivityIndicator,
  TouchableOpacity,
  Image as RNImage,
} from 'react-native';
import { Image } from 'expo-image';
import {
  mountTcgHoloCard,
  type ExtendedTcgCardHandle,
} from '../core/tcgHoloRenderer';
import type {
  CardRarityTier,
  LifeSealCardMeta,
  TcgCardAssets,
  TcgHoloParameters,
} from '../core/tcgTypes';
import {
  CARD_RARITY_TIERS,
  DEFAULT_LIFE_SEAL_META,
  DEFAULT_TCG_PARAMETERS,
} from '../core/tcgParameters';
import { renderLifeSealUiLayer } from '../utils/lifeSealUiRenderer';
import type { CardDefinition } from '../types/card';
import { PearlBlueFoilCard } from './PearlBlueFoilCard';
import { StaticCardView } from './StaticCardView';
import { useMotionAndRender } from '../hooks/useMotionAndRender';
import { markWebglContextLost } from '../services/RenderTierService';
import { useTheme } from '../theme/ThemeContext';

export interface TcgHoloCardRef {
  getHandle: () => ExtendedTcgCardHandle | null;
  flipCard: () => void;
  flipToFront: (durationMs?: number, onComplete?: () => void) => void;
  recenter: () => void;
  unsealCard: () => Promise<void>;
  resealCard: () => Promise<void>;
  setTier: (tier: CardRarityTier) => Promise<void>;
  updateBackTexture: (url: string) => Promise<void>;
  isBackFacing: () => boolean;
}

export interface TcgHoloCardProps {
  card?: CardDefinition | null;
  isSealed?: boolean;
  enableSectorUnseal?: boolean;
  tier?: CardRarityTier;
  initialRotationY?: number;
  customAssets?: Partial<TcgCardAssets>;
  customMeta?: Partial<LifeSealCardMeta>;
  initialParameters?: Partial<TcgHoloParameters>;
  cardWidth?: number;
  onCardReady?: (handle: ExtendedTcgCardHandle) => void;
  onFlipChange?: (flipped: boolean) => void;
  onUnseal?: () => void;
  onUnsealComplete?: () => void;
  onError?: (error: Error) => void;
  style?: any;
}

function resolveAssetUrl(source: any, fallbackAsset: any): string {
  const target = source || fallbackAsset;
  if (!target) return '';
  if (typeof target === 'string') return target;
  if (typeof target === 'object' && target.uri) return target.uri;
  if (typeof target === 'number') {
    try {
      const resolved = RNImage.resolveAssetSource(target);
      if (resolved?.uri) return resolved.uri;
    } catch {
      // ignore
    }
  }
  return '';
}

export const TcgHoloCard = forwardRef<TcgHoloCardRef, TcgHoloCardProps>(
  (
    {
      card,
      isSealed = false,
      enableSectorUnseal = false,
      tier = 'rare',
      initialRotationY = 0,
      customAssets,
      customMeta,
      initialParameters,
      cardWidth,
      onCardReady,
      onFlipChange,
      onUnseal,
      onUnsealComplete,
      onError,
      style,
    },
    ref
  ) => {
    const { colors } = useTheme();
    const { effectiveTier: renderQualityTier, renderConfig, reduceMotion } = useMotionAndRender();

    const hostRef = useRef<HTMLDivElement | null>(null);
    const handleRef = useRef<ExtendedTcgCardHandle | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [webglLost, setWebglLost] = useState(false);

    // 轻量静态降级模式下的正背面状态（Low 档 / 原生 / WebGL 上下文丢失均可用）
    const [fallbackFlipped, setFallbackFlipped] = useState(initialRotationY === 180);
    const [fallbackBackUrl, setFallbackBackUrl] = useState<string>('');
    const fallbackFlippedRef = useRef(fallbackFlipped);
    fallbackFlippedRef.current = fallbackFlipped;

    const currentMetaRef = useRef<LifeSealCardMeta>(DEFAULT_LIFE_SEAL_META);
    const currentTierRef = useRef<CardRarityTier>(tier);
    const onUnsealRef = useRef(onUnseal);
    onUnsealRef.current = onUnseal;
    const onUnsealCompleteRef = useRef(onUnsealComplete);
    onUnsealCompleteRef.current = onUnsealComplete;
    const onCardReadyRef = useRef(onCardReady);
    onCardReadyRef.current = onCardReady;

    const effectiveTier = (card?.tier as CardRarityTier) || tier || 'rare';
    currentTierRef.current = effectiveTier;
    const tierSpec = CARD_RARITY_TIERS[effectiveTier] || CARD_RARITY_TIERS.rare;

    // 判定是否走轻量静态/2.5D降级渲染（绝不白屏）
    const useLightweightFallback =
      Platform.OS !== 'web' ||
      !renderConfig.useWebglCard ||
      webglLost ||
      Boolean(errorMessage);

    // Helper to generate the Canvas 2D UI texture (WebGL tier)
    const generateUiTexture = async (
      sealed: boolean,
      targetTier: CardRarityTier = effectiveTier
    ) => {
      const spec = CARD_RARITY_TIERS[targetTier] || CARD_RARITY_TIERS.rare;
      const meta: LifeSealCardMeta = {
        ...DEFAULT_LIFE_SEAL_META,
        tier: targetTier,
        cardNumber: card?.cardCode || '#027',
        showSealCrest: sealed,
        taskHeader: card?.taskTitle || '今日奇遇 #027',
        taskMainText: card?.title || '去楼下便利店，\n买一瓶你没喝过的饮料。',
        taskSubText: card?.taskDescription || card?.subtitle || '不准研究配料表。',
        sectorState: sealed ? 'sealed' : 'redeemed',
        sectorCustomText: sealed ? '已封印' : '已兑现',
        rarityText: spec.defaultRarityText,
        ...customMeta,
      };
      currentMetaRef.current = meta;

      const uiDataUrl = await renderLifeSealUiLayer(meta, spec.rimColor, [1080, 1440]);
      return uiDataUrl;
    };

    // Expose imperative methods cleanly for BOTH WebGL and Low-tier fallback modes
    useImperativeHandle(ref, () => ({
      getHandle: () => handleRef.current,
      flipCard: () => {
        if (handleRef.current && !useLightweightFallback) {
          handleRef.current.flipCard();
        } else {
          const next = !fallbackFlippedRef.current;
          setFallbackFlipped(next);
          onFlipChange?.(next);
        }
      },
      flipToFront: (durationMs?: number, onComplete?: () => void) => {
        if (handleRef.current && !useLightweightFallback) {
          handleRef.current.flipToFront(durationMs, onComplete);
        } else {
          const fastMs = reduceMotion ? 60 : Math.min(durationMs || 260, 260);
          setTimeout(() => {
            setFallbackFlipped(false);
            onFlipChange?.(false);
            onComplete?.();
          }, fastMs);
        }
      },
      recenter: () => {
        handleRef.current?.recenter();
      },
      unsealCard: async () => {
        if (!handleRef.current || useLightweightFallback) return;
        const spec = CARD_RARITY_TIERS[currentTierRef.current] || CARD_RARITY_TIERS.rare;
        const layered = Boolean(
          card?.hasLayeredArt && card?.backgroundImage && card?.subjectImage
        );
        handleRef.current.setParameters({
          frostedBlur: 0.0,
          depth: layered ? 1.35 : 0.85,
          power: 1.05,
          rimColor: initialParameters?.rimColor || spec.rimColor,
          structureLightMode: spec.structureLightMode,
        });
        handleRef.current.triggerUnsealTransition();
      },
      resealCard: async () => {
        if (!handleRef.current || useLightweightFallback) return;
        const spec = CARD_RARITY_TIERS[currentTierRef.current] || CARD_RARITY_TIERS.rare;
        handleRef.current.setParameters({
          isSealed: true,
          frostedBlur: 0.14,
          depth: 0.42,
          power: 0.72,
          rimColor: spec.rimColor,
        });
        const newUiUrl = await generateUiTexture(true, currentTierRef.current);
        await handleRef.current.updateLayerTexture('ui', newUiUrl);
      },
      setTier: async (newTier: CardRarityTier) => {
        currentTierRef.current = newTier;
        if (!handleRef.current || useLightweightFallback) return;
        const spec = CARD_RARITY_TIERS[newTier] || CARD_RARITY_TIERS.rare;
        handleRef.current.setParameters({
          rimColor: spec.rimColor,
          structureLightMode: spec.structureLightMode,
        });
        const newUiUrl = await generateUiTexture(isSealed, newTier);
        await handleRef.current.updateLayerTexture('ui', newUiUrl);
      },
      updateBackTexture: async (url: string) => {
        setFallbackBackUrl(url || '');
        if (handleRef.current && !useLightweightFallback) {
          await handleRef.current.updateLayerTexture('back', url);
        }
      },
      isBackFacing: () => {
        if (handleRef.current && !useLightweightFallback) {
          return !!handleRef.current.isFlipped?.();
        }
        return fallbackFlippedRef.current;
      },
    }));

    // 当处于降级静态模式时，及时通知 onCardReady 防止开包流程卡死在加载等待
    useEffect(() => {
      if (!useLightweightFallback) return;
      setLoading(false);
      const timer = setTimeout(() => {
        onCardReadyRef.current?.(null as any);
      }, 40);
      return () => clearTimeout(timer);
    }, [useLightweightFallback, card?.id]);

    // 仅在 Web + High/Medium 且 WebGL 正常时挂载 WebGL 卡片引擎
    useEffect(() => {
      if (Platform.OS !== 'web' || useLightweightFallback || !hostRef.current) return;

      let cancelled = false;
      setLoading(true);
      setErrorMessage('');

      const mountCard = async () => {
        try {
          const uiUrl = await generateUiTexture(isSealed, effectiveTier);
          if (cancelled) return;

          const TRANSPARENT_PIXEL =
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
          const hasRealLayers = Boolean(
            card?.hasLayeredArt && card?.backgroundImage && card?.subjectImage
          );
          const isAlbumCard = Boolean(
            !hasRealLayers && card?.id?.startsWith('card-lp-') && card?.previewImage
          );

          const fallbackBg = require('../../assets/cards/forest_bg.jpg');
          const fallbackSub = require('../../assets/cards/link_subject.png');
          const fallbackBack = require('../../assets/packs/inner_lining_texture.png');

          const backgroundUrl = resolveAssetUrl(
            isAlbumCard ? card?.previewImage : card?.backgroundImage || card?.previewImage,
            customAssets?.background || fallbackBg
          );
          const characterUrl = isAlbumCard
            ? TRANSPARENT_PIXEL
            : resolveAssetUrl(card?.subjectImage, customAssets?.character || fallbackSub);
          const structureUrl = isAlbumCard
            ? backgroundUrl
            : resolveAssetUrl(
                card?.structureImage || card?.subjectImage,
                customAssets?.structure || fallbackSub
              );
          const backUrl =
            fallbackBackUrl ||
            resolveAssetUrl(card?.backLiningImage, customAssets?.back || fallbackBack);

          const assets: TcgCardAssets = {
            width: 1080,
            height: 1440,
            background: backgroundUrl,
            character: characterUrl,
            ui: uiUrl,
            structure: structureUrl,
            back: backUrl,
            ...customAssets,
          };

          const container = document.createElement('div');
          container.style.width = '100%';
          container.style.display = 'flex';
          container.style.justifyContent = 'center';
          container.style.alignItems = 'center';
          hostRef.current?.append(container);

          const unsealedDepth = hasRealLayers ? 1.35 : 0.85;
          const initialParams: any = {
            ...DEFAULT_TCG_PARAMETERS,
            rimColor: tierSpec.rimColor,
            structureLightMode: tierSpec.structureLightMode,
            isSealed,
            frostedBlur: isSealed ? 0.14 : 0.0,
            depth: isSealed ? 0.42 : unsealedDepth,
            power: isSealed ? 0.72 : 1.05,
            initialRotationY,
            ...initialParameters,
          };

          const handle = await mountTcgHoloCard(
            container,
            assets,
            initialParams,
            (err) => {
              if (!cancelled) {
                setErrorMessage(err.message);
                onError?.(err);
              }
            },
            (flipped) => {
              if (!cancelled) {
                onFlipChange?.(flipped);
              }
            },
            cardWidth,
            {
              enableSectorUnseal,
              qualityTier: renderQualityTier === 'medium' ? 'medium' : 'high',
              reduceMotion,
              onContextLost: () => {
                markWebglContextLost();
                if (!cancelled) {
                  setWebglLost(true);
                }
              },
              onUnseal: () => {
                if (cancelled) return;
                onUnsealRef.current?.();
                const spec =
                  CARD_RARITY_TIERS[currentTierRef.current] || CARD_RARITY_TIERS.rare;
                const layered = Boolean(
                  card?.hasLayeredArt && card?.backgroundImage && card?.subjectImage
                );
                handleRef.current?.setParameters({
                  frostedBlur: 0.0,
                  depth: layered ? 1.35 : 0.85,
                  power: 1.05,
                  rimColor: initialParameters?.rimColor || spec.rimColor,
                  structureLightMode: spec.structureLightMode,
                });
                generateUiTexture(false, currentTierRef.current).then((newUi) => {
                  if (!cancelled) {
                    void handleRef.current?.updateLayerTexture('ui', newUi);
                  }
                });
              },
              onUnsealComplete: () => {
                if (!cancelled) {
                  onUnsealCompleteRef.current?.();
                }
              },
            }
          );

          if (cancelled) {
            handle.dispose();
          } else {
            handleRef.current = handle;
            setLoading(false);
            onCardReadyRef.current?.(handle);
          }
        } catch (err: any) {
          if (!cancelled) {
            const msg = String(err?.message || err);
            setErrorMessage(msg);
            setLoading(false);
            onError?.(err instanceof Error ? err : new Error(msg));
          }
        }
      };

      void mountCard();

      return () => {
        cancelled = true;
        if (handleRef.current) {
          handleRef.current.dispose();
          handleRef.current = null;
        }
        if (hostRef.current) {
          hostRef.current.replaceChildren();
        }
      };
    }, [card?.id, cardWidth, renderQualityTier, reduceMotion, useLightweightFallback]);

    // Handle isSealed prop changes after mount
    useEffect(() => {
      if (!handleRef.current || useLightweightFallback) return;
      const spec = CARD_RARITY_TIERS[effectiveTier] || CARD_RARITY_TIERS.rare;
      if (isSealed) {
        handleRef.current.setParameters({
          isSealed: true,
          frostedBlur: 0.14,
          depth: 0.42,
          power: 0.72,
        });
      } else {
        const layered = Boolean(
          card?.hasLayeredArt && card?.backgroundImage && card?.subjectImage
        );
        handleRef.current.setParameters({
          isSealed: false,
          frostedBlur: 0.0,
          depth: layered ? 1.35 : 0.85,
          power: 1.05,
          rimColor: initialParameters?.rimColor || spec.rimColor,
          structureLightMode: spec.structureLightMode,
        });
      }

      generateUiTexture(isSealed, effectiveTier).then((newUi) => {
        handleRef.current?.updateLayerTexture('ui', newUi);
      });
    }, [isSealed, useLightweightFallback]);

    // Handle tier changes after mount
    useEffect(() => {
      if (!handleRef.current || useLightweightFallback) return;
      const spec = CARD_RARITY_TIERS[effectiveTier] || CARD_RARITY_TIERS.rare;
      handleRef.current.setParameters({
        rimColor: spec.rimColor,
        structureLightMode: spec.structureLightMode,
      });
      generateUiTexture(isSealed, effectiveTier).then((newUi) => {
        handleRef.current?.updateLayerTexture('ui', newUi);
      });
    }, [effectiveTier, useLightweightFallback]);

    // 1. 原生端（iOS / Android）或 Low 档 / WebGL 异常安全降级视图：绝不白屏
    if (useLightweightFallback) {
      const w = cardWidth || 320;
      const h = Math.round(w * (4 / 3));

      if (Platform.OS !== 'web' && renderQualityTier !== 'low') {
        return (
          <View style={[styles.wrapper, style]}>
            <PearlBlueFoilCard
              card={card || undefined}
              isSealed={isSealed}
              enableSectorUnseal={enableSectorUnseal}
              onUnseal={onUnseal}
              onUnsealComplete={onUnsealComplete}
              width={w}
              height={Math.round(w * 1.4)}
            />
          </View>
        );
      }

      const backAsset =
        fallbackBackUrl
          ? { uri: fallbackBackUrl }
          : card?.backLiningImage || require('../../assets/packs/inner_lining_texture.png');

      return (
        <View style={[styles.wrapper, style]}>
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={() => {
              const next = !fallbackFlipped;
              setFallbackFlipped(next);
              onFlipChange?.(next);
            }}
            style={[
              styles.lightweightFrame,
              {
                width: w,
                height: h,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            {fallbackFlipped ? (
              <Image
                source={backAsset}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : (
              <StaticCardView
                card={card || undefined}
                width={w}
                height={h}
                isSealed={isSealed}
              />
            )}
          </TouchableOpacity>

          {(webglLost || Boolean(errorMessage)) && (
            <View
              style={[
                styles.fallbackBadge,
                { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.fallbackBadgeText, { color: colors.textSecondary }]}>
                已自动切换为轻量高清卡片显示
              </Text>
            </View>
          )}
        </View>
      );
    }

    // 2. Web High / Medium 档位：完整 WebGL 全息卡面
    return (
      <View style={[styles.wrapper, style]}>
        {loading && (
          <View
            style={[
              styles.loadingOverlay,
              initialRotationY === 180 && { backgroundColor: 'transparent' },
            ]}
          >
            <ActivityIndicator size="small" color={colors.accent} />
            {initialRotationY !== 180 && (
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                加载卡片中…
              </Text>
            )}
          </View>
        )}
        <div
          ref={hostRef}
          style={{ width: '100%', display: 'flex', justifyContent: 'center' }}
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  lightweightFrame: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 6,
  },
  fallbackBadge: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  fallbackBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.32)',
    borderRadius: 16,
  },
  loadingText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
});
