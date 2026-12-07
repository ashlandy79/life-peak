import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { subscribeNotice, type NoticePayload, type NoticeTone } from '../../services/NoticeService';
import { MicroSound } from '../../services/MicroSoundService';

const TONE_ACCENT: Record<NoticeTone, string> = {
  success: '#7CE8FF',
  achievement: '#FDE047',
  info: '#C084FC',
};

/**
 * 借鉴 `xiaxia-motion-library` 08-rm16-01「流体通知岛」：
 * - 从 44×44 圆形徽章弹性展宽为暗夜毛玻璃消息胶囊，随后文字错峰渐入
 * - PC 端鼠标悬停自动暂停 3.2s 倒计时，移开或点击即时收拢退场
 */
export const FluidNoticeHost: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const targetWidth = Math.min(Math.max(windowWidth - 32, 260), 380);

  const [current, setCurrent] = useState<NoticePayload | null>(null);
  const queueRef = useRef<NoticePayload[]>([]);
  const activeRef = useRef<NoticePayload | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pillWidthSV = useSharedValue(44);
  const pillHeightSV = useSharedValue(44);
  const pillOpacitySV = useSharedValue(0);
  const contentOpacitySV = useSharedValue(0);
  const contentTranslateYSV = useSharedValue(8);

  const clearTimers = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  };

  const triggerDismiss = useCallback(() => {
    clearTimers();
    contentOpacitySV.value = withTiming(0, { duration: 130, easing: Easing.out(Easing.quad) });
    contentTranslateYSV.value = withTiming(6, { duration: 130 });
    pillWidthSV.value = withDelay(
      60,
      withSpring(44, { damping: 20, stiffness: 220 })
    );
    pillHeightSV.value = withDelay(
      60,
      withSpring(44, { damping: 20, stiffness: 220 })
    );
    pillOpacitySV.value = withDelay(180, withTiming(0, { duration: 160 }));

    dismissTimerRef.current = setTimeout(() => {
      activeRef.current = null;
      const next = queueRef.current.shift() || null;
      if (next) {
        presentNotice(next);
      } else {
        setCurrent(null);
      }
    }, 360);
  }, []);

  const scheduleHide = useCallback(
    (delayMs: number) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        triggerDismiss();
      }, delayMs);
    },
    [triggerDismiss]
  );

  const presentNotice = useCallback(
    (payload: NoticePayload) => {
      clearTimers();
      activeRef.current = payload;
      setCurrent(payload);

      pillWidthSV.value = 44;
      pillHeightSV.value = 44;
      pillOpacitySV.value = withTiming(1, { duration: 140 });
      contentOpacitySV.value = 0;
      contentTranslateYSV.value = 8;

      pillWidthSV.value = withSpring(targetWidth, { damping: 18, stiffness: 180 });
      pillHeightSV.value = withSpring(64, { damping: 18, stiffness: 180 });
      contentOpacitySV.value = withDelay(140, withTiming(1, { duration: 220 }));
      contentTranslateYSV.value = withDelay(
        140,
        withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) })
      );

      const tone = payload.tone || 'success';
      if (tone === 'info') {
        MicroSound.tick();
      } else if (tone === 'achievement') {
        MicroSound.success();
      } else {
        MicroSound.chime();
      }

      if (Platform.OS !== 'web') {
        try {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {
          // ignore
        }
      }

      scheduleHide(3200);
    },
    [targetWidth, scheduleHide]
  );

  useEffect(() => {
    const unsubscribe = subscribeNotice((payload) => {
      if (activeRef.current) {
        queueRef.current.push(payload);
        return;
      }
      presentNotice(payload);
    });
    return () => {
      unsubscribe();
      clearTimers();
    };
  }, [presentNotice]);

  const capsuleAnimStyle = useAnimatedStyle(() => ({
    width: pillWidthSV.value,
    height: pillHeightSV.value,
    opacity: pillOpacitySV.value,
  }));

  const textAnimStyle = useAnimatedStyle(() => ({
    opacity: contentOpacitySV.value,
    transform: [{ translateY: contentTranslateYSV.value }],
  }));

  if (!current) return null;

  const tone: NoticeTone = current.tone || 'success';
  const accentColor = TONE_ACCENT[tone];

  return (
    <View
      style={[
        styles.overlayRoot,
        { top: Math.max(insets.top, 12) + 10 },
      ]}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={triggerDismiss}
        onHoverIn={() => {
          if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
          }
        }}
        onHoverOut={() => {
          if (activeRef.current) {
            scheduleHide(1800);
          }
        }}
      >
        <Animated.View
          style={[
            styles.capsule,
            capsuleAnimStyle,
            Platform.OS === 'web'
              ? ({ className: 'fluid-notice-glass' } as any)
              : null,
          ]}
        >
          <View
            style={[
              styles.iconBadge,
              {
                borderColor: `${accentColor}66`,
                backgroundColor: `${accentColor}1F`,
              },
            ]}
          >
            <Text style={[styles.iconText, { color: accentColor }]}>
              {current.icon || '✦'}
            </Text>
          </View>

          <Animated.View style={[styles.textWrap, textAnimStyle]}>
            <View style={styles.titleRow}>
              <View style={[styles.accentDot, { backgroundColor: accentColor }]} />
              <Text style={styles.titleText} numberOfLines={1}>
                {current.title}
              </Text>
            </View>
            {!!current.subtitle && (
              <Text style={styles.subtitleText} numberOfLines={1}>
                {current.subtitle}
              </Text>
            )}
          </Animated.View>
        </Animated.View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
  },
  capsule: {
    borderRadius: 32,
    backgroundColor: 'rgba(20, 22, 31, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 10,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.42,
    shadowRadius: 20,
    elevation: 18,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconText: {
    fontSize: 15,
    fontWeight: '800',
  },
  textWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
  },
  titleText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.3,
  },
  subtitleText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: 'rgba(226, 232, 240, 0.8)',
    marginTop: 2,
  },
});
