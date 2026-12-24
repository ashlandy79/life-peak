import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Image as RNImage,
} from 'react-native';
import {
  mountTcgHoloCard,
  type ExtendedTcgCardHandle,
} from '../core/tcgHoloRenderer';
import type {
  CardBackMemorySnapshot,
  LifeSealCardMeta,
  TcgCardAssets,
  TcgHoloParameters,
} from '../core/tcgTypes';
import {
  DEFAULT_LIFE_SEAL_META,
  DEFAULT_TCG_PARAMETERS,
  getCardMaterialRenderProfile,
} from '../core/tcgParameters';
import { renderLifeSealUiLayer } from '../utils/lifeSealUiRenderer';
import { renderMindstoneDefaultBackDataUrl } from '../utils/mindstoneVectors';
import type { CardDefinition } from '../types/card';
import { PearlBlueFoilCard } from './PearlBlueFoilCard';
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
  updateBackTexture: (url: string) => Promise<void>;
  isBackFacing: () => boolean;
  enableGyroscope: () => Promise<boolean>;
  disableGyroscope: () => void;
  isGyroscopeEnabled: () => boolean;
}

export interface TcgHoloCardProps {
  card?: CardDefinition | null;
  isSealed?: boolean;
  enableSectorUnseal?: boolean;
  initialRotationY?: number;
  customAssets?: Partial<TcgCardAssets>;
  customMeta?: Partial<LifeSealCardMeta>;
  initialParameters?: Partial<TcgHoloParameters>;
  memoryBackData?: CardBackMemorySnapshot;
  cardWidth?: number;
  onCardReady?: (handle: ExtendedTcgCardHandle) => void;
  onFlipChange?: (flipped: boolean) => void;
  onUnseal?: () => void;
  onUnsealComplete?: () => void;
  onError?: (error: Error) => void;
  style?: any;
}

function resolveAssetUrl(source: any, fallbackAsset?: any): string {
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
      initialRotationY = 0,
      customAssets,
      customMeta,
      initialParameters,
      memoryBackData,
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
    const { colors, isDark } = useTheme();
    const { effectiveTier: renderQualityTier, renderConfig, reduceMotion } =
      useMotionAndRender();

    const hostRef = useRef<HTMLDivElement | null>(null);
    const handleRef = useRef<ExtendedTcgCardHandle | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [webglLost, setWebglLost] = useState(false);

    const [fallbackFlipped, setFallbackFlipped] = useState(initialRotationY === 180);
    const [fallbackBackUrl, setFallbackBackUrl] = useState<string>('');
    const fallbackFlippedRef = useRef(fallbackFlipped);
    fallbackFlippedRef.current = fallbackFlipped;

    const onUnsealRef = useRef(onUnseal);
    onUnsealRef.current = onUnseal;
    const onUnsealCompleteRef = useRef(onUnsealComplete);
    onUnsealCompleteRef.current = onUnsealComplete;
    const onCardReadyRef = useRef(onCardReady);
    onCardReadyRef.current = onCardReady;

    const materialProfile = getCardMaterialRenderProfile(card);

    const useLightweightFallback =
      Platform.OS !== 'web' ||
      !renderConfig.useWebglCard ||
      webglLost ||
      Boolean(errorMessage);

    const generateUiTexture = async (sealed: boolean) => {
      const meta: LifeSealCardMeta = {
        ...DEFAULT_LIFE_SEAL_META,
        tier: card?.editionType === 'seasonal' ? 'rare' : 'common',
        editionType: card?.editionType || 'daily',
        seasonalLabel: card?.seasonalLabel,
        badgeCategory: card?.eventCategory || 'self',
        badgeCustomText: card?.eventCategory || 'self',
        cardNumber: card?.cardCode || 'LP-0001',
        showSealCrest: sealed,
        taskHeader: card?.seriesName || 'LIFE PACK',
        taskMainText: card?.title || '今日生活小事',
        taskSubText: card?.subtitle || '',
        tags: [],
        sectorState: sealed ? 'sealed' : 'redeemed',
        sectorCustomText: sealed ? '待启封' : '已收藏',
        rarityText:
          card?.editionType === 'seasonal'
            ? card?.seasonalLabel || 'SEASONAL EDITION'
            : 'DAILY EDITION',
        ...customMeta,
      };
      return renderLifeSealUiLayer(meta, materialProfile.rimColor, [1080, 1440]);
    };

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
        handleRef.current.setParameters({
          frostedBlur: 0.0,
          depth: card?.hasLayeredArt ? 1.15 : 0.75,
          midgroundDepth: card?.midgroundImage ? 1.05 : 0.0,
          power: materialProfile.power,
          rimColor: materialProfile.rimColor,
          customRimColor: materialProfile.customRimColor,
          customBeamColor: materialProfile.customBeamColor,
          useCustomColors: materialProfile.useCustomColors,
          structureLightMode: materialProfile.structureLightMode,
        });
        handleRef.current.triggerUnsealTransition();
      },
      resealCard: async () => {
        if (!handleRef.current || useLightweightFallback) return;
        handleRef.current.setParameters({
          isSealed: true,
          frostedBlur: 0.24,
          depth: 0.45,
          power: 0.55,
        });
        const newUiUrl = await generateUiTexture(true);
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
      enableGyroscope: async () => {
        if (handleRef.current && !useLightweightFallback) {
          return handleRef.current.enableGyroscope();
        }
        return false;
      },
      disableGyroscope: () => {
        handleRef.current?.disableGyroscope();
      },
      isGyroscopeEnabled: () => {
        return !!handleRef.current?.isGyroscopeEnabled?.();
      },
    }));

    useEffect(() => {
      if (!useLightweightFallback) return;
      setLoading(false);
      const timer = setTimeout(() => {
        onCardReadyRef.current?.(null as any);
      }, 36);
      return () => clearTimeout(timer);
    }, [useLightweightFallback, card?.id]);

    useEffect(() => {
      if (Platform.OS !== 'web' || useLightweightFallback || !hostRef.current) return;

      let cancelled = false;
      setLoading(true);
      setErrorMessage('');

      const mountCard = async () => {
        try {
          const uiUrl = await generateUiTexture(isSealed);
          if (cancelled) return;

          const mindstoneDefaultBack = renderMindstoneDefaultBackDataUrl(
            card?.editionType === 'seasonal'
          );
          const fallbackBack = require('../../assets/cards/card_back.png');
          const backgroundUrl = resolveAssetUrl(
            card?.backgroundImage || card?.previewImage,
            customAssets?.background
          );
          const midgroundUrl = card?.midgroundImage
            ? resolveAssetUrl(card.midgroundImage)
            : customAssets?.midground || undefined;
          const characterUrl = resolveAssetUrl(
            card?.subjectImage || card?.previewImage,
            customAssets?.character
          );
          const structureUrl = resolveAssetUrl(
            card?.structureImage || card?.subjectImage || card?.previewImage,
            customAssets?.structure
          );
          const backUrl =
            fallbackBackUrl ||
            customAssets?.back ||
            mindstoneDefaultBack ||
            resolveAssetUrl(card?.backLiningImage, fallbackBack);

          const assets: TcgCardAssets = {
            width: 1080,
            height: 1440,
            background: backgroundUrl,
            midground: midgroundUrl,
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

          const initialParams: any = {
            ...DEFAULT_TCG_PARAMETERS,
            rimColor: materialProfile.rimColor,
            customRimColor: materialProfile.customRimColor,
            customBeamColor: materialProfile.customBeamColor,
            useCustomColors: materialProfile.useCustomColors,
            opticalMask: materialProfile.opticalMask,
            structureLightMode: materialProfile.structureLightMode,
            rimStrength: materialProfile.rimStrength,
            bloomIntensity: materialProfile.bloomIntensity,
            glareIntensity: materialProfile.glareIntensity,
            beamIntensity: materialProfile.beamIntensity,
            starIntensity: materialProfile.starIntensity,
            isSealed,
            frostedBlur: isSealed ? 0.22 : 0.0,
            depth: isSealed ? 0.48 : 1.15,
            midgroundDepth: midgroundUrl ? (isSealed ? 0.45 : 1.05) : 0.0,
            power: isSealed ? 0.55 : materialProfile.power,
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
                handleRef.current?.setParameters({
                  frostedBlur: 0.0,
                  depth: 1.15,
                  midgroundDepth: midgroundUrl ? 1.05 : 0.0,
                  power: materialProfile.power,
                });
                generateUiTexture(false).then((newUi) => {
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

    useEffect(() => {
      if (!handleRef.current || useLightweightFallback) return;
      handleRef.current.setParameters({
        isSealed,
        frostedBlur: isSealed ? 0.22 : 0.0,
        depth: isSealed ? 0.48 : 1.15,
        midgroundDepth: card?.midgroundImage ? (isSealed ? 0.45 : 1.05) : 0.0,
        power: isSealed ? 0.55 : materialProfile.power,
      });
      generateUiTexture(isSealed).then((newUi) => {
        handleRef.current?.updateLayerTexture('ui', newUi);
      });
    }, [isSealed, useLightweightFallback]);

    if (useLightweightFallback) {
      const w = cardWidth || 310;
      const h = Math.round(w * (4 / 3));
      return (
        <View style={[styles.wrapper, style]}>
          <PearlBlueFoilCard
            card={card || undefined}
            width={w}
            height={h}
            isSealed={isSealed}
            flipped={fallbackFlipped}
            onToggleFlip={() => {
              const next = !fallbackFlipped;
              setFallbackFlipped(next);
              onFlipChange?.(next);
            }}
            memoryBackData={memoryBackData}
            isDarkTheme={isDark}
          />
          {(webglLost || Boolean(errorMessage)) && (
            <View
              style={[
                styles.fallbackBadge,
                { backgroundColor: colors.surfaceSecondary, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.fallbackBadgeText, { color: colors.textSecondary }]}>
                已切换至实体高清卡面
              </Text>
            </View>
          )}
        </View>
      );
    }

    const reservedHeight = Math.round((cardWidth || 310) * (4 / 3)) + 24;

    return (
      <View style={[styles.wrapper, { minHeight: reservedHeight }, style]}>
        {loading && (
          <View
            pointerEvents="none"
            style={[
              styles.loadingOverlay,
              initialRotationY === 180 && { backgroundColor: 'transparent' },
            ]}
          >
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        )}
        <div
          ref={hostRef}
          style={{ width: '100%', minHeight: reservedHeight, display: 'flex', justifyContent: 'center', alignItems: 'center' }}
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
    borderRadius: 18,
  },
});
