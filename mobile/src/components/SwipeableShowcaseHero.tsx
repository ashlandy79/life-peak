import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import type { SeriesProgressSnapshot } from '../services/contracts';
import { getIpProfile } from '../utils/cardDimensions';
import { useTheme } from '../theme/ThemeContext';
import { MicroSound } from '../services/MicroSoundService';

interface SwipeableShowcaseHeroProps {
  seriesList: SeriesProgressSnapshot[];
  activeIndex: number;
  onIndexChange: (nextIndex: number) => void;
  onPress3DReward: (snapshot: SeriesProgressSnapshot) => void;
}

/**
 * LIFE PACK V2.1 系列轮播头图（融合设计拆解 ② Swipe Hero + ④ Linked Headline & Progress-as-Background）：
 * - 左右轻滑切换 4 大主题系列，标题与角色形象同步淡出淡入
 * - 进度即背景条（Progress-as-Background）优雅呈现当前系列收集进度 (X/6)
 * - 底部提供专属「3D 潮玩毕业奖励」直达入口
 */
export const SwipeableShowcaseHero: React.FC<SwipeableShowcaseHeroProps> = ({
  seriesList,
  activeIndex,
  onIndexChange,
  onPress3DReward,
}) => {
  const { colors, isDark } = useTheme();
  const safeList = seriesList.length > 0 ? seriesList : [];
  const clampedIdx = Math.min(Math.max(0, activeIndex), Math.max(0, safeList.length - 1));
  const current = safeList[clampedIdx] || null;

  const [edgeHint, setEdgeHint] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dragX = useSharedValue(0);
  const contentOpacity = useSharedValue(1);
  const contentTranslateY = useSharedValue(0);
  const progressFill = useSharedValue(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    const ratio = current.totalCount > 0 ? current.collectedCount / current.totalCount : 0;
    progressFill.value = withSpring(Math.min(1, Math.max(0, ratio)), {
      damping: 20,
      stiffness: 140,
    });
  }, [current?.series.id, current?.collectedCount, current?.totalCount]);

  const showEdgeHint = (msg: string) => {
    setEdgeHint(msg);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setEdgeHint(null), 1300);
  };

  const transitionToIndex = (targetIdx: number) => {
    if (safeList.length === 0) return;
    if (targetIdx < 0) {
      showEdgeHint('已经是第一个系列');
      return;
    }
    if (targetIdx >= safeList.length) {
      showEdgeHint('已经翻到最后一个系列');
      return;
    }
    MicroSound.tick();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }

    contentOpacity.value = withSequence(
      withTiming(0.2, { duration: 110, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) })
    );
    contentTranslateY.value = withSequence(
      withTiming(5, { duration: 110 }),
      withSpring(0, { damping: 18, stiffness: 200 })
    );
    setTimeout(() => {
      onIndexChange(targetIdx);
    }, 105);
  };

  const handlePanCommit = (translationX: number) => {
    if (translationX < -42) {
      transitionToIndex(clampedIdx + 1);
    } else if (translationX > 42) {
      transitionToIndex(clampedIdx - 1);
    }
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-18, 18])
    .failOffsetY([-16, 16])
    .onUpdate((e) => {
      dragX.value = Math.max(-44, Math.min(44, e.translationX * 0.25));
    })
    .onEnd((e) => {
      dragX.value = withSpring(0, { damping: 18, stiffness: 220 });
      runOnJS(handlePanCommit)(e.translationX);
    });

  const heroAnimStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [
      { translateX: dragX.value },
      { translateY: contentTranslateY.value },
    ],
  }));

  const progressBgStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progressFill.value * 100)}%`,
  }));

  if (!current) return null;

  const { series, collectedCount, totalCount, isUnlocked3D } = current;
  const ipProfile = getIpProfile(series.featuredIpId);

  return (
    <GestureDetector gesture={panGesture}>
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        {/* 进度即背景微光条（Progress-as-Background） */}
        <View style={styles.progressBgTrack} pointerEvents="none">
          <Animated.View
            style={[
              styles.progressBgFill,
              progressBgStyle,
              {
                backgroundColor: isDark
                  ? `${series.accentColor}22`
                  : `${series.accentColor}16`,
              },
            ]}
          />
        </View>

        <Animated.View style={[styles.heroInner, heroAnimStyle]}>
          {/* 顶部序列指示与翻页箭头 */}
          <View style={styles.topRow}>
            <View style={styles.seriesBadgeRow}>
              <View style={[styles.seriesDot, { backgroundColor: series.accentColor }]} />
              <Text style={[styles.seriesCode, { color: colors.textMuted }]}>
                {series.code} · {ipProfile?.name || 'LIFE PACK'}主理
              </Text>
            </View>

            <View style={styles.navArrows}>
              <TouchableOpacity
                onPress={() => transitionToIndex(clampedIdx - 1)}
                style={[styles.arrowBtn, { borderColor: colors.border }]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.arrowGlyph, { color: colors.textSecondary }]}>‹</Text>
              </TouchableOpacity>
              <Text style={[styles.pageNum, { color: colors.textMuted }]}>
                {clampedIdx + 1}/{safeList.length}
              </Text>
              <TouchableOpacity
                onPress={() => transitionToIndex(clampedIdx + 1)}
                style={[styles.arrowBtn, { borderColor: colors.border }]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.arrowGlyph, { color: colors.textSecondary }]}>›</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 中央联名标题 + 角色立绘 */}
          <View style={styles.middleRow}>
            <View style={styles.textCol}>
              <Text style={[styles.seriesTitle, { color: colors.textPrimary }]}>
                {series.title}
              </Text>
              <Text
                style={[styles.seriesSubtitle, { color: colors.textSecondary }]}
                numberOfLines={2}
              >
                {series.subtitle}
              </Text>
            </View>

            {ipProfile?.stickerAsset && (
              <Image
                source={ipProfile.stickerAsset}
                style={styles.ipPortrait}
                contentFit="contain"
              />
            )}
          </View>

          {/* 底部进度计数 + 3D 手办毕业奖励入口 */}
          <View style={styles.bottomRow}>
            <View style={styles.countGroup}>
              <Text style={[styles.countBig, { color: colors.textPrimary }]}>
                {collectedCount}
              </Text>
              <Text style={[styles.countTotal, { color: colors.textMuted }]}>
                / {totalCount} 张
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.rewardPill,
                {
                  backgroundColor: isUnlocked3D
                    ? isDark
                      ? '#F4F2EC'
                      : '#18181B'
                    : isDark
                    ? 'rgba(255,255,255,0.06)'
                    : 'rgba(24,24,27,0.05)',
                  borderColor: isUnlocked3D ? 'transparent' : colors.border,
                },
              ]}
              onPress={() => onPress3DReward(current)}
              activeOpacity={0.82}
            >
              <Text
                style={[
                  styles.rewardPillText,
                  {
                    color: isUnlocked3D
                      ? isDark
                        ? '#0E1015'
                        : '#FFFFFF'
                      : colors.textPrimary,
                  },
                ]}
              >
                {isUnlocked3D
                  ? `✦ 360° 赏玩 ${series.reward3dTitle}`
                  : `集齐解锁 · ${series.reward3dTitle}`}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {edgeHint && (
          <View style={styles.edgeToastWrap} pointerEvents="none">
            <View style={styles.edgeToast}>
              <Text style={styles.edgeToastText}>{edgeHint}</Text>
            </View>
          </View>
        )}
      </View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  progressBgTrack: {
    ...StyleSheet.absoluteFill,
  },
  progressBgFill: {
    height: '100%',
  },
  heroInner: {
    padding: 18,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seriesBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  seriesDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  seriesCode: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  navArrows: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  arrowBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowGlyph: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: -2,
  },
  pageNum: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  middleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  textCol: {
    flex: 1,
    gap: 4,
  },
  seriesTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  seriesSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  ipPortrait: {
    width: 74,
    height: 74,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  countGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  countBig: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  countTotal: {
    fontSize: 12,
    fontWeight: '600',
  },
  rewardPill: {
    paddingHorizontal: 13,
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  edgeToastWrap: {
    position: 'absolute',
    bottom: 12,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  edgeToast: {
    backgroundColor: 'rgba(24, 24, 27, 0.86)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  edgeToastText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
});
