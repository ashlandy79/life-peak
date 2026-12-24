import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';

interface CollectionMixBarProps {
  totalCount: number;
  collectedCount: number;
  seasonalCollectedCount?: number;
  onSelectFilter?: (filterKey: 'COLLECTED' | 'UNCOLLECTED') => void;
}

/**
 * LIFE PACK V2.1 极简二元收藏进度条（已去等级化，彻底移除「稀有度占比」）：
 * 仅干净呈现「已收藏 / 待邂逅」两段比例，轻触即可联动筛选下方图鉴。
 */
export const CollectionMixBar: React.FC<CollectionMixBarProps> = ({
  totalCount,
  collectedCount,
  seasonalCollectedCount = 0,
  onSelectFilter,
}) => {
  const { colors, isDark } = useTheme();
  const safeTotal = Math.max(1, totalCount);
  const uncollectedCount = Math.max(0, totalCount - collectedCount);
  const collectedPct = Math.round((collectedCount / safeTotal) * 100);

  const widthPct = useSharedValue(0);

  useEffect(() => {
    widthPct.value = withSpring(collectedPct, { damping: 18, stiffness: 135 });
  }, [collectedPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.min(100, Math.max(0, widthPct.value))}%`,
  }));

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.headerRow}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => onSelectFilter?.('COLLECTED')}
          style={styles.statItem}
        >
          <View
            style={[
              styles.dot,
              { backgroundColor: isDark ? '#F4F2EC' : '#18181B' },
            ]}
          />
          <Text style={[styles.statLabel, { color: colors.textPrimary }]}>
            已收藏 {collectedCount}
          </Text>
          {seasonalCollectedCount > 0 && (
            <Text style={[styles.seasonalNote, { color: colors.accent }]}>
              含 {seasonalCollectedCount} 张时节限定
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => onSelectFilter?.('UNCOLLECTED')}
          style={styles.statItem}
        >
          <Text style={[styles.statMuted, { color: colors.textMuted }]}>
            待邂逅 {uncollectedCount} · {collectedPct}%
          </Text>
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.track,
          {
            backgroundColor: isDark
              ? 'rgba(255,255,255,0.08)'
              : 'rgba(24,24,27,0.07)',
          },
        ]}
      >
        <Animated.View
          style={[
            styles.fill,
            fillStyle,
            { backgroundColor: isDark ? '#F4F2EC' : '#18181B' },
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 13,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  seasonalNote: {
    fontSize: 11,
    fontWeight: '600',
  },
  statMuted: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});
