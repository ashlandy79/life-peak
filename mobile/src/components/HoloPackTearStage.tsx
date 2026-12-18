// mobile/src/components/HoloPackTearStage.tsx
// 跨端统一全息撕包舞台（V1.0 三档自适应 + 完整彩带爆裂演出 + 点击触发自动撕开）：
// - High / Medium 档：iOS/Android 基于 react-native-webview，Web 基于透明 iframe；
// - Low 档（轻量省电 / WebGL 降级）：纯 RN/CSS 2.5D 轻量滑撕/轻触撕包舞台，零 iframe、零重粒子、绝不白屏。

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
  type MobilePackRarity,
} from '../utils/mobilePackStageHtml';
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
  rarity?: MobilePackRarity;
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
  // Web srcDoc iframe 中无 <base href>，需将相对路径转为绝对 origin URL，同时避免破坏 SVG/CSS 片段引用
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
 * Low 档位轻量 2.5D 撕包舞台：支持向右滑动撕开与轻触开启，零 WebGL / 零 iframe，绝不白屏
 */
const LightweightPackTearStage = forwardRef<
  HoloPackTearStageRef,
  {
    width: number;
    height: number;
    frontImage?: any;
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

    const triggerComplete = useCallback(() => {
      if (completedRef.current) return;
      completedRef.current = true;
      setProgress(1);
      onTearProgress?.(1);
      onTearCelebrateStart?.();

      if (Platform.OS !== 'web' && hapticsEnabled) {
        try {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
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
        duration: 280,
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
            if (pct >= 0.55) {
              triggerComplete();
            } else {
              setProgress(0);
              onTearProgress?.(0);
            }
          },
        }),
      [onTearProgress, triggerComplete, width]
    );

    const topStripTranslateY = splitAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, -28],
    });
    const topStripOpacity = splitAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0],
    });
    const bodyScale = splitAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0.96],
    });

    return (
      <View
        style={[styles.lightContainer, { width, height }]}
        {...panResponder.panHandlers}
      >
        <Animated.View
          style={[
            styles.lightPackCard,
            {
              width,
              height,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              transform: [{ scale: bodyScale }],
            },
          ]}
        >
          <Image
            source={packAsset}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />

          <Animated.View
            style={[
              styles.lightTearStrip,
              {
                opacity: topStripOpacity,
                transform: [{ translateY: topStripTranslateY }],
              },
            ]}
          >
            <View style={styles.lightTearTrack}>
              <View
                style={[
                  styles.lightTearFill,
                  {
                    width: `${Math.round(progress * 100)}%`,
                    backgroundColor: colors.gold,
                  },
                ]}
              />
            </View>
          </Animated.View>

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

        <Text style={[styles.lightModeHint, { color: colors.textSecondary }]}>
          轻量省电模式 · 2.5D 快捷拆包
        </Text>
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
      rarity = 'rare',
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

    const onProgressRef = useRef(onTearProgress);
    onProgressRef.current = onTearProgress;
    const onCelebrateRef = useRef(onTearCelebrateStart);
    onCelebrateRef.current = onTearCelebrateStart;
    const onCompleteRef = useRef(onTearComplete);
    onCompleteRef.current = onTearComplete;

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

    const useLightweight = !renderConfig.useHeavyPackStage || webviewFailed;

    useImperativeHandle(ref, () => ({
      triggerAutoTear: () => {
        if (useLightweight) {
          lightRef.current?.triggerAutoTear();
          return;
        }
        if (Platform.OS === 'web' && iframeRef.current?.contentWindow) {
          iframeRef.current.contentWindow.postMessage(
            JSON.stringify({ type: 'triggerAutoTear' }),
            '*'
          );
          return;
        }
        if (Platform.OS !== 'web' && webviewRef.current?.injectJavaScript) {
          webviewRef.current.injectJavaScript(
            'window.triggerAutoTear && window.triggerAutoTear(); true;'
          );
          return;
        }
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
              rarity,
              soundEnabled,
              packWidth: width,
              qualityTier: effectiveTier === 'medium' ? 'medium' : 'high',
              reduceMotion,
            }),
      [
        frontUrl,
        backUrl,
        rarity,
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
          } else if (msg.type === 'anticipation') {
            triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
          } else if (msg.type === 'tearing_celebration') {
            triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
            onProgressRef.current?.(1);
            onCelebrateRef.current?.();
          } else if (msg.type === 'opened') {
            onProgressRef.current?.(1);
            onCompleteRef.current?.();
          }
        } catch {
          // ignore malformed bridge message
        }
      },
      [triggerHaptic]
    );

    // Web iframe postMessage listener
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
          reduceMotion={reduceMotion}
          hapticsEnabled={hapticsEnabled}
          onTearProgress={onTearProgress}
          onTearCelebrateStart={onTearCelebrateStart}
          onTearComplete={onTearComplete}
        />
      );
    }

    // 留出宽裕透明溢出画布空间，确保彩带、彩纸喷射与星环扩散不被 iframe 边界裁切
    const stageW = Math.max(width + 130, 380);
    const stageH = Math.max(height + 180, 580);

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
  },
  lightPackCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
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
    fontWeight: '700',
  },
  lightModeHint: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 10,
  },
});
