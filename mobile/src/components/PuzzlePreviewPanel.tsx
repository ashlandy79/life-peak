import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { DoodleCat, DoodleSparkle, DoodlePuzzlePiece } from './DoodleDeco';
import { PuzzleState } from '../types/task';
import { componentSizes, typography } from '../theme/tokens';

interface PuzzlePreviewPanelProps {
  puzzleState: PuzzleState;
  onPress?: () => void;
}

export const PuzzlePreviewPanel: React.FC<PuzzlePreviewPanelProps> = ({
  puzzleState,
  onPress,
}) => {
  const { colors, isDark } = useTheme();
  const { totalPieces, collectedPieceIndices, name } = puzzleState;
  const collectedCount = collectedPieceIndices.length;
  const remainingCount = Math.max(0, totalPieces - collectedCount);

  const containerBg = isDark
    ? 'rgba(16, 38, 64, 0.88)'
    : 'rgba(255, 253, 247, 0.92)';
  const accentGold = colors.gold;

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: containerBg,
          borderColor: colors.border,
          marginHorizontal: componentSizes.pageHorizontalPadding, // 严格规范 20 px
        },
      ]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      {/* 顶部微光 */}
      {isDark && <div className="golden-sheen-beam-night" />}
      {!isDark && <div className="golden-sheen-beam-day" />}

      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <DoodleSparkle size={16} color={accentGold} style={styles.sparkleIcon} />
          <Text style={[styles.titleText, { color: colors.textPrimary }]}>今日拼图</Text>
        </View>

        <View
          style={[
            styles.badge,
            {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(36, 68, 92, 0.08)',
              borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(36, 68, 92, 0.15)',
            },
          ]}
        >
          <Text style={[styles.badgeText, { color: isDark ? colors.textPrimary : colors.brand }]}>
            {collectedCount}/{totalPieces}
          </Text>
        </View>
      </View>

      <Text style={[styles.subtitleText, { color: colors.textSecondary }]}>{name}</Text>

      {/* Main Puzzle Row with Slots & Mascot */}
      <View style={styles.contentRow}>
        {/* 5 Puzzle Slots */}
        <View style={styles.slotsContainer}>
          {Array.from({ length: totalPieces }).map((_, index) => {
            const isUnlocked = collectedPieceIndices.includes(index);
            return (
              <View
                key={index}
                style={[
                  styles.slotBox,
                  isUnlocked
                    ? [
                        styles.slotBoxUnlocked,
                        {
                          backgroundColor: colors.brand,
                          borderColor: colors.gold,
                        },
                      ]
                    : [
                        styles.slotBoxLocked,
                        {
                          backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.04)',
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)',
                        },
                      ],
                ]}
              >
                <DoodlePuzzlePiece
                  size={16}
                  color={isUnlocked ? '#FFFFFF' : colors.textSecondary}
                  filled={isUnlocked}
                />
                <Text
                  style={[
                    styles.slotIndexText,
                    { color: isUnlocked ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {index + 1}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Mascot Cat & Bubble */}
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
                { color: isDark ? colors.holoBlue : colors.brand },
              ]}
            >
              {remainingCount === 0 ? '已集齐✨' : `还差 ${remainingCount} 片~`}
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
    borderRadius: componentSizes.panelRadius, // 22 px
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
    fontSize: typography.sectionTitle.fontSize, // 18 px
    fontWeight: '600',
    lineHeight: typography.sectionTitle.lineHeight, // 26 px
    letterSpacing: 0.5,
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
    fontSize: typography.caption.fontSize, // 12 px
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
    gap: 8,
  },
  slotBox: {
    width: 38,
    height: 48,
    borderRadius: componentSizes.cardRadius, // 12–16 px
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  slotBoxUnlocked: {
    shadowColor: '#FDE047',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 2,
  },
  slotBoxLocked: {},
  slotIndexText: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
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
