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
import type { CardDefinition } from '../types/card';
import {
  ChevronLeftGlyph,
  ChevronRightGlyph,
  ArrowUpRightGlyph,
  LayersGlyph,
} from './VideoStyleIcons';
import { MicroSound } from '../services/MicroSoundService';

interface SwipeableShowcaseHeroProps {
  cards: CardDefinition[];
  activeIndex: number;
  collectedSet: Set<string>;
  onIndexChange: (nextIndex: number) => void;
  onPressPreviewSheet: (card: CardDefinition) => void;
  onPressOpenCard: (card: CardDefinition) => void;
}

/**
 * 源自参考视频 06 · Swipe the Hero（头图左右滑翻篇）：
 * - 横向滑动位移超过 44px 即切换上一张/下一张精选藏品卡
 * - 主图与大标题先淡出再平滑切换新卡，下方筛选栏与图鉴列表原地不动
 * - 滑到首尾尽头时触发弹性回弹，并弹出黑色药丸提示「已经是最新藏品 / 已经是第一张藏品」
 * - 轻触头图可升起不压暗的 Scrimless 速览面板，且面板开启期间头图依然可自由左右翻篇
 */
export const SwipeableShowcaseHero: React.FC<SwipeableShowcaseHeroProps> = ({
  cards,
  activeIndex,
  collectedSet,
  onIndexChange,
  onPressPreviewSheet,
  onPressOpenCard,
}) => {
  const safeCards = cards.length > 0 ? cards : [];
  const clampedIdx = Math.min(Math.max(0, activeIndex), Math.max(0, safeCards.length - 1));
  const activeCard = safeCards[clampedIdx] || null;

  const [edgeToast, setEdgeToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dragX = useSharedValue(0);
  const contentOpacity = useSharedValue(1);
  const contentScale = useSharedValue(1);
  const toastOpacity = useSharedValue(0);
  const toastY = useSharedValue(8);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const triggerEdgeToast = (msg: string) => {
    MicroSound.tick();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } catch {}
    }
    setEdgeToast(msg);
    toastOpacity.value = withTiming(1, { duration: 180 });
    toastY.value = withSpring(0, { damping: 16, stiffness: 240 });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      toastOpacity.value = withTiming(0, { duration: 240 });
      toastY.value = withTiming(8, { duration: 240 });
    }, 1500);
  };

  const transitionToIndex = (targetIdx: number) => {
    if (safeCards.length === 0) return;
    if (targetIdx < 0) {
      triggerEdgeToast('已经是最新藏品 · Already the latest');
      return;
    }
    if (targetIdx >= safeCards.length) {
      triggerEdgeToast('已经翻到最后一幅精选');
      return;
    }
    MicroSound.tick();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
    // 视频 06 动效：标题和主图先淡出再切换新卡淡入
    contentOpacity.value = withSequence(
      withTiming(0.18, { duration: 135, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) })
    );
    contentScale.value = withSequence(
      withTiming(0.975, { duration: 135 }),
      withSpring(1, { damping: 18, stiffness: 220 })
    );
    setTimeout(() => {
      onIndexChange(targetIdx);
    }, 125);
  };

  const handlePanCommit = (translationX: number) => {
    // 严格遵循视频 06 阈值：横向位移超过 44px 切卡
    if (translationX < -44) {
      transitionToIndex(clampedIdx + 1);
    } else if (translationX > 44) {
      transitionToIndex(clampedIdx - 1);
    }
  };

  const panGesture = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      // 边界增加橡皮筋阻尼感
      const atStart = clampedIdx === 0 && e.translationX > 0;
      const atEnd = clampedIdx >= safeCards.length - 1 && e.translationX < 0;
      const damp = atStart || atEnd ? 0.22 : 0.42;
      dragX.value = Math.max(-72, Math.min(72, e.translationX * damp));
    })
    .onEnd((e) => {
      dragX.value = withSpring(0, { damping: 15, stiffness: 260 });
      runOnJS(handlePanCommit)(e.translationX);
    });

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: dragX.value },
      { scale: contentScale.value },
    ],
  }));

  const contentFadeStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
  }));

  const toastAnimStyle = useAnimatedStyle(() => ({
    opacity: toastOpacity.value,
    transform: [{ translateY: toastY.value }],
  }));

  if (!activeCard) return null;

  const isCollected = collectedSet.has(activeCard.id);
  const displayTags = [
    activeCard.rarityTag || 'SSR',
    ...(activeCard.tags || []).slice(0, 2),
  ];

  return (
    <View style={styles.outer}>
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.heroCard, cardAnimStyle]}>
          <TouchableOpacity
            activeOpacity={0.95}
            onPress={() => {
              MicroSound.tick();
              onPressPreviewSheet(activeCard);
            }}
            style={StyleSheet.absoluteFill}
          >
            <Animated.View style={[StyleSheet.absoluteFill, contentFadeStyle]}>
              <Image
                source={
                  activeCard.previewImage ||
                  require('../../assets/cards/album/card_01.png')
                }
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={180}
              />

              {/* 顶部柔和压暗 + 底部渐变护字层 */}
              <View style={styles.topScrim} pointerEvents="none" />
              <View style={styles.bottomScrimSoft} pointerEvents="none" />
              <View style={styles.bottomScrimDeep} pointerEvents="none" />

              {/* 顶部元信息条 */}
              <View style={styles.topMetaRow}>
                <View style={styles.codeGlassPill}>
                  <Text style={styles.codeGlassText}>
                    {`${activeCard.cardCode || '#027'} · ${
                      isCollected ? '已入册 ✦' : '精选预告'
                    }`}
                  </Text>
                </View>

                <View style={styles.counterGlassPill}>
                  <Text style={styles.counterGlassText}>
                    {`${String(clampedIdx + 1).padStart(2, '0')} / ${String(
                      safeCards.length
                    ).padStart(2, '0')}`}
                  </Text>
                </View>
              </View>

              {/* 底部主标题 + 磨砂标签胶囊 */}
              <View style={styles.bottomContent}>
                <Text style={styles.heroTitle} numberOfLines={2}>
                  {activeCard.title}
                </Text>
                <Text style={styles.heroQuote} numberOfLines={1}>
                  {activeCard.quote || activeCard.subtitle}
                </Text>

                <View style={styles.tagsRow}>
                  {displayTags.map((tag, i) => (
                    <View
                      key={`${tag}-${i}`}
                      style={[
                        styles.tagPill,
                        i === 0 && styles.tagPillHighlight,
                      ]}
                    >
                      <Text style={styles.tagPillText}>{tag}</Text>
                    </View>
                  ))}
                  <Text style={styles.swipeMicroHint}>← 左右滑翻篇 →</Text>
                </View>
              </View>
            </Animated.View>
          </TouchableOpacity>

          {/* 源自视频 06 stillhours 同款：底部悬浮深色控制药丸条 */}
          <View style={styles.controlDockRow} pointerEvents="box-none">
            <View style={styles.controlGlassBar}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  MicroSound.tick();
                  onPressPreviewSheet(activeCard);
                }}
                style={styles.controlIconBtn}
                accessibilityLabel="速览系列卡片"
              >
                <LayersGlyph size={16} color="#F4F6FA" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => transitionToIndex(clampedIdx - 1)}
                style={styles.controlIconBtn}
                accessibilityLabel="上一张精选"
              >
                <ChevronLeftGlyph size={17} color="#F4F6FA" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => transitionToIndex(clampedIdx + 1)}
                style={styles.controlIconBtn}
                accessibilityLabel="下一张精选"
              >
                <ChevronRightGlyph size={17} color="#F4F6FA" />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => {
                  MicroSound.tick();
                  onPressOpenCard(activeCard);
                }}
                style={styles.controlPrimaryPill}
              >
                <Text style={styles.controlPrimaryText}>2.5D 鉴赏</Text>
                <ArrowUpRightGlyph size={15} color="#0D1017" />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </GestureDetector>

      {/* 边界回弹提示药丸（滑到首尾尽头弹出） */}
      {edgeToast && (
        <Animated.View
          pointerEvents="none"
          style={[styles.edgeToastPill, toastAnimStyle]}
        >
          <Text style={styles.edgeToastText}>{edgeToast}</Text>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    marginBottom: 14,
    position: 'relative',
  },
  heroCard: {
    height: 292,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: '#121622',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.24,
    shadowRadius: 22,
    elevation: 10,
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 76,
    backgroundColor: 'rgba(8, 10, 18, 0.34)',
  },
  bottomScrimSoft: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 175,
    backgroundColor: 'rgba(8, 10, 18, 0.36)',
  },
  bottomScrimDeep: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 118,
    backgroundColor: 'rgba(8, 10, 18, 0.62)',
  },
  topMetaRow: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeGlassPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(12, 16, 28, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
  },
  codeGlassText: {
    color: '#F4F6FA',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  counterGlassPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(12, 16, 28, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
  },
  counterGlassText: {
    color: '#E6C98B',
    fontSize: 11,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  bottomContent: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 66,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 0.3,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  heroQuote: {
    color: 'rgba(244, 246, 250, 0.84)',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 10,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  tagPillHighlight: {
    backgroundColor: 'rgba(230, 201, 139, 0.26)',
    borderColor: 'rgba(230, 201, 139, 0.65)',
  },
  tagPillText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  swipeMicroHint: {
    marginLeft: 'auto',
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: 10.5,
    fontWeight: '700',
  },
  controlDockRow: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
    alignItems: 'center',
  },
  controlGlassBar: {
    width: '100%',
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(15, 18, 28, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 4,
  },
  controlIconBtn: {
    width: 36,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  controlPrimaryPill: {
    marginLeft: 'auto',
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: '#F6C28B',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  controlPrimaryText: {
    color: '#0D1017',
    fontSize: 12,
    fontWeight: '900',
  },
  edgeToastPill: {
    position: 'absolute',
    bottom: -14,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(17, 19, 27, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 20,
  },
  edgeToastText: {
    color: '#F4F6FA',
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
