// mobile/src/components/HoloPackTearStage.tsx
// 跨端统一全息撕包舞台：iOS/Android 原生基于 react-native-webview，Web 端基于透明 iframe

import React, { useMemo, useCallback, useEffect, useRef } from 'react';
import { View, StyleSheet, Platform, Image as RNImage } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  buildMobileHoloPackHtml,
  type MobilePackRarity,
} from '../utils/mobilePackStageHtml';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const WebViewComponent = Platform.OS !== 'web' ? require('react-native-webview').WebView : null;

export interface HoloPackTearStageProps {
  width: number;
  height: number;
  frontImage?: any;
  backImage?: any;
  rarity?: MobilePackRarity;
  soundEnabled?: boolean;
  hapticsEnabled?: boolean;
  onTearProgress?: (progress: number) => void;
  onTearComplete?: () => void;
}

function resolvePackUri(source: any, fallbackAsset: any, webFallbackPath: string): string {
  if (typeof source === 'string' && source.trim()) return source;
  if (source && typeof source === 'object' && source.uri) return source.uri;
  try {
    const resolved = RNImage.resolveAssetSource(source || fallbackAsset);
    if (resolved?.uri) return resolved.uri;
  } catch {
    // ignore
  }
  return webFallbackPath;
}

export const HoloPackTearStage: React.FC<HoloPackTearStageProps> = ({
  width,
  height,
  frontImage,
  backImage,
  rarity = 'rare',
  soundEnabled = true,
  hapticsEnabled = true,
  onTearProgress,
  onTearComplete,
}) => {
  const onProgressRef = useRef(onTearProgress);
  onProgressRef.current = onTearProgress;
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

  const htmlContent = useMemo(
    () =>
      buildMobileHoloPackHtml({
        frontUrl,
        backUrl,
        rarity,
        soundEnabled,
        baseHref: Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : undefined,
      }),
    [frontUrl, backUrl, rarity, soundEnabled]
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
        } else if (msg.type === 'opened') {
          triggerHaptic(Haptics.ImpactFeedbackStyle.Heavy);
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
    if (Platform.OS !== 'web') return;
    const onMsg = (e: MessageEvent) => {
      if (typeof e.data === 'string') {
        handleBridgePayload(e.data);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [handleBridgePayload]);

  const stageW = Math.max(width + 48, 340);
  const stageH = Math.max(height + 80, 520);

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, { width: stageW, height: stageH }]}>
        <iframe
          title="HoloPackTearStage"
          srcDoc={htmlContent}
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
          onMessage={(event: any) => {
            if (event?.nativeEvent?.data) {
              handleBridgePayload(event.nativeEvent.data);
            }
          }}
        />
      ) : null}
    </View>
  );
};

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
});
