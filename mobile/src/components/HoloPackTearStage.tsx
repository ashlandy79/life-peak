// mobile/src/components/HoloPackTearStage.tsx
// V2.1 四拍实体卡包物理撕裂舞台：
// - High / Medium 档：iOS/Android 基于 react-native-webview，Web 基于透明 iframe（真实铝箔撕裂 + 卡背滑出）
// - Low 档（轻量省电 / WebGL 降级）：纯 RN 2.5D 轻量滑撕 + 卡背浮现舞台，零重粒子、绝不白屏

import React, {
  useMemo,
  useCallback,
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  forwardRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Image as RNImage,
  PanResponder,
  TouchableOpacity,
  Animated,
  Easing,
} from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import {
  buildMobileHoloPackHtml,
  resolvePackVisualTheme,
} from '../utils/mobilePackStageHtml';
import type { CardDefinition } from '../types/card';
import { useMotionAndRender } from '../hooks/useMotionAndRender';
import { useTheme } from '../theme/ThemeContext';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const WebViewComponent =
  Platform.OS !== 'web' ? require('react-native-webview').WebView : null;

export interface HoloPackTearStageRef {
  triggerAutoTear: () => void;
}

export interface HoloPackTearStageProps {
  width: number;
  height: number;
  frontImage?: any;
  backImage?: any;
  card?: CardDefinition | null;
  soundEnabled?: boolean;
  hapticsEnabled?: boolean;
  onTearProgress?: (progress: number) => void;
  onTearCelebrateStart?: () => void;
  onTearComplete?: () => void;
}

function resolvePackUri(
  source: any,
  fallbackAsset: any,
  webFallbackPath: string
): string {
  let raw = '';
  if (typeof source === 'string' && source.trim()) {
    raw = source.trim();
  } else if (source && typeof source === 'object' && source.uri) {
    raw = String(source.uri).trim();
  } else {
    try {
      const resolved = RNImage.resolveAssetSource(source || fallbackAsset);
      if (resolved?.uri) raw = resolved.uri;
    } catch {
      // ignore
    }
  }
  const finalUri = raw || webFallbackPath;
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    finalUri.startsWith('/') &&
    !finalUri.startsWith('//')
  ) {
    return `${window.location.origin}${finalUri}`;
  }
  return finalUri;
}

/**
 * Low 档位轻量 2.5D 撕包舞台：支持向右滑动撕开与轻触开启，卡背自袋口轻柔浮现
 */
const LightweightPackTearStage = forwardRef<
  HoloPackTearStageRef,
  {
    width: number;
    height: number;
    frontImage?: any;
    accentColor: string;
    reduceMotion: boolean;
    hapticsEnabled: boolean;
    onTearProgress?: (progress: number) => void;
    onTearCelebrateStart?: () => void;
    onTearComplete?: () => void;
  }
>(
  (
    {
      width,
      height,
      frontImage,
      accentColor,
      reduceMotion,
      hapticsEnabled,
      onTearProgress,
      onTearCelebrateStart,
      onTearComplete,
    },
    ref
  ) => {
    const { colors } = useTheme();
    const [progress, setProgress] = useState(0);
    const completedRef = useRef(false);
    const splitAnim = useRef(new Animated.Value(0)).current;

    const packAsset =
      frontImage || require('../../assets/packs/lifepack_series01_front.png');
    const cardBackAsset = require('../../assets/cards/card_back.png');

    const triggerComplete = useCallback(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      setProgress(1);
      onTearProgress?.(1);
      onTearCelebrateStart?.();

      if (Platform.OS !== 'web' && hapticsEnabled) {
        try {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch {
          // ignore
        }
      }

      if (reduceMotion) {
        splitAnim.setValue(1);
        onTearComplete?.();
        return;
      }

      Animated.timing(splitAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        onTearComplete?.();
      });
    }, [
      hapticsEnabled,
      onTearCelebrateStart,
      onTearComplete,
      onTearProgress,
      reduceMotion,
      splitAnim,
    ]);

    useImperativeHandle(ref, () => ({
      triggerAutoTear: triggerComplete,
    }));

    const panResponder = useMemo(
      () =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => !completedRef.current,
          onMoveShouldSetPanResponder: (_, g) =>
            !completedRef.current && Math.abs(g.dx) > 6,
          onPanResponderMove: (_, g) => {
            if (completedRef.current) return;
            const pct = Math.max(
              0,
              Math.min(1, g.dx / Math.max(140, width * 0.72))
            );
            setProgress(pct);
            onTearProgress?.(pct);
            if (pct >= 0.72) {
              triggerComplete();
            }
          },
          onPanResponderRelease: (_, g) => {
            if (completedRef.current) return;
            const pct = Math.max(
              0,
              Math.min(1, g.dx / Math.max(140, width * 0.72))
            );
            if (pct >= 0.52) {
              triggerComplete();
            } else {
              setProgress(0);
              onTearProgress?.(0);
            }
          },
        }),
      [onTearProgress, triggerComplete, width]
    );

    const cardSlideY = splitAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [26, -8],
    });
    const cardOpacity = splitAnim.interpolate({
      inputRange: [0, 0.25, 1],
      outputRange: [0, 1, 1],
    });
    const packDropY = splitAnim.interpolate({
      inputRange: [0, 0.4, 1],
      outputRange: [0, 8, 56],
    });
    const packOpacity = splitAnim.interpolate({
      inputRange: [0, 0.45, 1],
      outputRange: [1, 0.9, 0],
    });

    const emergingW = Math.round(width * 0.86);
    const emergingH = Math.round(emergingW * 1.4);

    return (
      <View
        style={[styles.lightContainer, { width, height }]}
        {...panResponder.panHandlers}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.lightEmergingCard,
            {
              width: emergingW,
              height: emergingH,
              opacity: cardOpacity,
              transform: [{ translateY: cardSlideY }],
            },
          ]}
        >
          <Image
            source={cardBackAsset}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.lightPackCard,
            {
              width,
              height,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: packOpacity,
              transform: [{ translateY: packDropY }],
            },
          ]}
        >
          <Image
            source={packAsset}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />

          <View style={styles.lightTearStrip}>
            <View style={styles.lightTearTrack}>
              <View
                style={[
                  styles.lightTearFill,
                  {
                    width: `${Math.round(progress * 100)}%`,
                    backgroundColor: accentColor,
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.lightTearBottomWrap}>
            <TouchableOpacity
              onPress={triggerComplete}
              activeOpacity={0.85}
              style={[
                styles.lightTearPill,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.lightTearPillText, { color: colors.textPrimary }]}>
                {progress > 0.05
                  ? `正在撕开 ${Math.round(progress * 100)}%`
                  : '向右划开或轻触拆包 ⟶'}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    );
  }
);

export const HoloPackTearStage = forwardRef<
  HoloPackTearStageRef,
  HoloPackTearStageProps
>(
  (
    {
      width,
      height,
      frontImage,
      backImage,
      card,
      soundEnabled = true,
      hapticsEnabled = true,
      onTearProgress,
      onTearCelebrateStart,
      onTearComplete,
    },
    ref
  ) => {
    const { renderConfig, effectiveTier, reduceMotion } = useMotionAndRender();
    const [webviewFailed, setWebviewFailed] = useState(false);

    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const webviewRef = useRef<any>(null);
    const lightRef = useRef<HoloPackTearStageRef | null>(null);
    const autoTearFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const openedOnceRef = useRef<boolean>(false);

    useEffect(() => {
      return () => {
        if (autoTearFallbackRef.current) {
          clearTimeout(autoTearFallbackRef.current);
          autoTearFallbackRef.current = null;
        }
      };
    }, []);

    const onProgressRef = useRef(onTearProgress);
    onProgressRef.current = onTearProgress;
    const onCelebrateRef = useRef(onTearCelebrateStart);
    onCelebrateRef.current = onTearCelebrateStart;
    const onCompleteRef = useRef(onTearComplete);
    onCompleteRef.current = onTearComplete;

    const visualTheme = useMemo(() => resolvePackVisualTheme(card), [card]);

    const frontUrl = useMemo(
      () =>
        resolvePackUri(
          frontImage,
          require('../../assets/packs/lifepack_series01_front.png'),
          '/packs/lifepack_series01_front.png'
        ),
      [frontImage]
    );

    const backUrl = useMemo(
      () =>
        resolvePackUri(
          backImage,
          require('../../assets/packs/lifepack_series01_back.png'),
          '/packs/lifepack_series01_back.png'
        ),
      [backImage]
    );

    const cardBackUrl = useMemo(
      () =>
        resolvePackUri(
          undefined,
          require('../../assets/cards/card_back.png'),
          '/cards/card_back.png'
        ),
      []
    );

    const useLightweight = !renderConfig.useHeavyPackStage || webviewFailed;

    useImperativeHandle(ref, () => ({
      triggerAutoTear: () => {
        if (useLightweight) {
          lightRef.current?.triggerAutoTear();
          return;
        }
        if (autoTearFallbackRef.current) {
          clearTimeout(autoTearFallbackRef.current);
        }
        autoTearFallbackRef.current = setTimeout(() => {
          if (!openedOnceRef.current) {
            openedOnceRef.current = true;
            onProgressRef.current?.(1);
            onCelebrateRef.current?.();
            onCompleteRef.current?.();
          }
        }, 1350);

        if (Platform.OS === 'web' && iframeRef.current?.contentWindow) {
          const win = iframeRef.current.contentWindow as any;
          try {
            if (typeof win.triggerAutoTear === 'function') {
              win.triggerAutoTear();
            } else {
              win.postMessage(JSON.stringify({ type: 'triggerAutoTear' }), '*');
            }
          } catch {
            try {
              win.postMessage(JSON.stringify({ type: 'triggerAutoTear' }), '*');
            } catch {
              // fallback timer handles it
            }
          }
          return;
        }
        if (Platform.OS !== 'web' && webviewRef.current?.injectJavaScript) {
          webviewRef.current.injectJavaScript(
            'window.triggerAutoTear && window.triggerAutoTear(); true;'
          );
          return;
        }
        openedOnceRef.current = true;
        onCompleteRef.current?.();
      },
    }));

    const htmlContent = useMemo(
      () =>
        useLightweight
          ? ''
          : buildMobileHoloPackHtml({
              frontUrl,
              backUrl,
              cardBackUrl,
              slitGlowHex: visualTheme.slitGlowHex,
              secondaryGlowHex: visualTheme.secondaryGlowHex,
              isSeasonal: visualTheme.isSeasonal,
              seasonalTheme: visualTheme.seasonalTheme,
              soundEnabled,
              packWidth: width,
              qualityTier: effectiveTier === 'medium' ? 'medium' : 'high',
              reduceMotion,
            }),
      [
        frontUrl,
        backUrl,
        cardBackUrl,
        visualTheme,
        soundEnabled,
        width,
        effectiveTier,
        reduceMotion,
        useLightweight,
      ]
    );

    const triggerHaptic = useCallback(
      (style: Haptics.ImpactFeedbackStyle) => {
        if (Platform.OS === 'web' || !hapticsEnabled) return;
        try {
          void Haptics.impactAsync(style);
        } catch {
          // ignore
        }
      },
      [hapticsEnabled]
    );

    const handleBridgePayload = useCallback(
      (rawData: string) => {
        try {
          const msg = JSON.parse(rawData);
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'grab') {
            triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
          } else if (msg.type === 'progress') {
            const p = typeof msg.p === 'number' ? msg.p : 0;
            onProgressRef.current?.(p);
            if (p > 0.08 && p < 0.92) {
              triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
            }
          } else if (msg.type === 'tearing_celebration') {
            triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
            onProgressRef.current?.(1);
            onCelebrateRef.current?.();
          } else if (msg.type === 'opened') {
            openedOnceRef.current = true;
            if (autoTearFallbackRef.current) {
              clearTimeout(autoTearFallbackRef.current);
              autoTearFallbackRef.current = null;
            }
            onProgressRef.current?.(1);
            onCompleteRef.current?.();
          }
        } catch {
          // ignore malformed bridge message
        }
      },
      [triggerHaptic]
    );

    useEffect(() => {
      if (Platform.OS !== 'web' || useLightweight) return;
      const onMsg = (e: MessageEvent) => {
        if (typeof e.data === 'string') {
          handleBridgePayload(e.data);
        }
      };
      window.addEventListener('message', onMsg);
      return () => window.removeEventListener('message', onMsg);
    }, [handleBridgePayload, useLightweight]);

    if (useLightweight) {
      return (
        <LightweightPackTearStage
          ref={lightRef}
          width={width}
          height={height}
          frontImage={frontImage}
          accentColor={visualTheme.slitGlowHex}
          reduceMotion={reduceMotion}
          hapticsEnabled={hapticsEnabled}
          onTearProgress={onTearProgress}
          onTearCelebrateStart={onTearCelebrateStart}
          onTearComplete={onTearComplete}
        />
      );
    }

    const stageW = Math.min(Math.max(width + 44, 300), 360);
    const stageH = Math.min(Math.max(height + 44, 380), 470);

    if (Platform.OS === 'web') {
      return (
        <View style={[styles.container, { width: stageW, height: stageH }]}>
          <iframe
            ref={iframeRef}
            title="HoloPackTearStage"
            srcDoc={htmlContent}
            onError={() => setWebviewFailed(true)}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              backgroundColor: 'transparent',
              overflow: 'hidden',
            }}
          />
        </View>
      );
    }

    return (
      <View style={[styles.container, { width: stageW, height: stageH }]}>
        {WebViewComponent ? (
          <WebViewComponent
            ref={webviewRef}
            originWhitelist={['*']}
            source={{ html: htmlContent }}
            style={styles.webview}
            containerStyle={styles.webview}
            backgroundColor="transparent"
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            allowFileAccess={true}
            allowUniversalAccessFromFileURLs={true}
            mixedContentMode="always"
            mediaPlaybackRequiresUserAction={false}
            allowsInlineMediaPlayback={true}
            onError={() => setWebviewFailed(true)}
            onMessage={(event: any) => {
              if (event?.nativeEvent?.data) {
                handleBridgePayload(event.nativeEvent.data);
              }
            }}
          />
        ) : (
          <LightweightPackTearStage
            ref={lightRef}
            width={width}
            height={height}
            frontImage={frontImage}
            accentColor={visualTheme.slitGlowHex}
            reduceMotion={reduceMotion}
            hapticsEnabled={hapticsEnabled}
            onTearProgress={onTearProgress}
            onTearCelebrateStart={onTearCelebrateStart}
            onTearComplete={onTearComplete}
          />
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  webview: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
  },
  lightContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  lightEmergingCard: {
    position: 'absolute',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#1C202A',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 10,
  },
  lightPackCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 8,
  },
  lightTearStrip: {
    position: 'absolute',
    top: '12%',
    left: 14,
    right: 14,
    alignItems: 'center',
  },
  lightTearBottomWrap: {
    position: 'absolute',
    bottom: 16,
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  lightTearTrack: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
    overflow: 'hidden',
  },
  lightTearFill: {
    height: '100%',
    borderRadius: 2,
  },
  lightTearPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  lightTearPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
