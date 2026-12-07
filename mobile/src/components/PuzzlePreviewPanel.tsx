import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';
import { DoodleCat, DoodleSparkle, DoodlePuzzlePiece } from './DoodleDeco';
import { PuzzleState } from '../types/task';
import { componentSizes, typography } from '../theme/tokens';

interface PuzzlePreviewPanelProps {
  puzzleState: PuzzleState;
  onPress?: () => void;
}

const PREVIEW_BOARD_W = 205;
const PREVIEW_BOARD_H = 54;

/**
 * 藏品切片拼图预览板块：
 * - 5 块横向真实原画藏品切片，已完成槽位透出彩色插画局部与金边，未收集槽位为暗色磨砂锁格
 * - 数量变化时触发 Apple 奖章式「咔哒嵌入 (Snap-in Spring)」微弹动效
 */
export const PuzzlePreviewPanel: React.FC<PuzzlePreviewPanelProps> = ({
  puzzleState,
  onPress,
}) => {
  const { colors, isDark } = useTheme();
  const { totalPieces, collectedPieceIndices, name, previewImage } = puzzleState;
  const collectedCount = collectedPieceIndices.length;
  const remainingCount = Math.max(0, totalPieces - collectedCount);
  const artSource = previewImage || require('../../assets/cards/ip_v1/lp_0120_preview.jpg');

  const snapScale = useSharedValue(1);
  useEffect(() => {
    snapScale.value = withSequence(
      withTiming(1.045, { duration: 120 }),
      withSpring(1, { damping: 11, stiffness: 220 })
    );
  }, [collectedCount]);

  const snapAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: snapScale.value }],
  }));

  const containerBg = isDark
    ? 'rgba(17, 19, 27, 0.86)'
    : 'rgba(255, 255, 255, 0.92)';
  const accentGold = colors.gold;

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: containerBg,
          borderColor: remainingCount === 0 ? accentGold : colors.border,
          marginHorizontal: componentSizes.pageHorizontalPadding,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.86}
    >
      {Platform.OS === 'web' && isDark && <div className="golden-sheen-beam-night" />}
      {Platform.OS === 'web' && !isDark && <div className="golden-sheen-beam-day" />}

      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <DoodleSparkle size={16} color={accentGold} style={styles.sparkleIcon} />
          <Text style={[styles.titleText, { color: colors.textPrimary }]}>今日拼图</Text>
          <Text style={[styles.tapHintBadge, { color: colors.textSecondary }]}>检视画框 ›</Text>
        </View>

        <View
          style={[
            styles.badge,
            {
              backgroundColor:
                remainingCount === 0
                  ? 'rgba(229, 194, 125, 0.18)'
                  : isDark
                  ? 'rgba(255, 255, 255, 0.08)'
                  : 'rgba(36, 68, 92, 0.08)',
              borderColor:
                remainingCount === 0
                  ? accentGold
                  : isDark
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(36, 68, 92, 0.15)',
            },
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              {
                color:
                  remainingCount === 0
                    ? accentGold
                    : isDark
                    ? colors.textPrimary
                    : colors.brand,
              },
            ]}
          >
            {collectedCount}/{totalPieces}
          </Text>
        </View>
      </View>

      <Text style={[styles.subtitleText, { color: colors.textSecondary }]}>{name}</Text>

      {/* Main Puzzle Row with Real Sliced Artwork & Mascot */}
      <View style={styles.contentRow}>
        <Animated.View style={[styles.slotsContainer, snapAnimStyle]}>
          {Array.from({ length: totalPieces }).map((_, index) => {
            const isUnlocked = collectedPieceIndices.includes(index);
            const sliceW = 36;
            const sliceH = PREVIEW_BOARD_H;
            const offsetX = -(index * (PREVIEW_BOARD_W / totalPieces));

            return (
              <View
                key={index}
                style={[
                  styles.slotBox,
                  {
                    width: sliceW,
                    height: sliceH,
                    borderColor: isUnlocked
                      ? accentGold
                      : isDark
                      ? 'rgba(255, 255, 255, 0.10)'
                      : 'rgba(13, 16, 23, 0.10)',
                  },
                  isUnlocked && styles.slotBoxUnlocked,
                ]}
              >
                <Image
                  source={artSource}
                  style={{
                    position: 'absolute',
                    left: offsetX,
                    top: 0,
                    width: PREVIEW_BOARD_W,
                    height: sliceH,
                    opacity: isUnlocked ? 1 : 0.16,
                  }}
                  contentFit="cover"
                />
                {!isUnlocked && (
                  <View
                    style={[
                      styles.lockedSlotTint,
                      {
                        backgroundColor: isDark
                          ? 'rgba(10, 13, 22, 0.65)'
                          : 'rgba(241, 245, 249, 0.72)',
                      },
                    ]}
                  >
                    <DoodlePuzzlePiece size={14} color={colors.textSecondary} filled={false} />
                    <Text style={[styles.slotIndexText, { color: colors.textSecondary }]}>
                      {index + 1}
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </Animated.View>

        <View style={styles.mascotContainer}>
          <View
            style={[
              styles.mascotBubble,
              {
                backgroundColor: isDark ? 'rgba(101, 189, 242, 0.18)' : 'rgba(214, 174, 114, 0.18)',
                borderColor: isDark ? 'rgba(101, 189, 242, 0.35)' : 'rgba(214, 174, 114, 0.35)',
              },
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                { color: remainingCount === 0 ? accentGold : isDark ? colors.holoBlue : colors.brand },
              ]}
            >
              {remainingCount === 0 ? '已集齐✨' : `还差 ${remainingCount} 片`}
            </Text>
          </View>
          <DoodleCat size={28} color={colors.textPrimary} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
    marginBottom: 16,
    borderRadius: componentSizes.panelRadius,
    padding: 18,
    borderWidth: 1.2,
    position: 'relative',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sparkleIcon: {
    marginRight: 6,
  },
  titleText: {
    fontSize: typography.sectionTitle.fontSize,
    fontWeight: '700',
    lineHeight: typography.sectionTitle.lineHeight,
    letterSpacing: 0.5,
  },
  tapHintBadge: {
    marginLeft: 8,
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.72,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  subtitleText: {
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    marginTop: 2,
    marginBottom: 14,
    letterSpacing: 0.2,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slotBox: {
    borderRadius: 11,
    borderWidth: 1.2,
    overflow: 'hidden',
    position: 'relative',
  },
  slotBoxUnlocked: {
    shadowColor: '#FDE047',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 2,
  },
  lockedSlotTint: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  slotIndexText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotBubble: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 4,
  },
  bubbleText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
});
