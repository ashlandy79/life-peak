import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';

export interface CollectionMixSegment {
  key: string;
  label: string;
  count: number;
  percent: number;
  color: string;
}

interface CollectionMixBarProps {
  totalCount: number;
  collectedCount: number;
  rareCollectedCount: number;
  uncollectedCount: number;
  onSelectFilter?: (filterKey: 'COLLECTED' | 'RARE' | 'UNCOLLECTED') => void;
}

const AnimatedMixRow: React.FC<{
  segment: CollectionMixSegment;
  delayMs: number;
  isDark: boolean;
  textPrimary: string;
  textSecondary: string;
  onPress?: () => void;
}> = ({ segment, delayMs, isDark, textPrimary, textSecondary, onPress }) => {
  const widthPct = useSharedValue(0);

  useEffect(() => {
    widthPct.value = withDelay(
      delayMs,
      withSpring(Math.max(segment.percent, segment.count > 0 ? 4 : 0), {
        damping: 18,
        stiffness: 130,
      })
    );
  }, [segment.percent, segment.count, delayMs]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value}%`,
  }));

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={styles.rowWrap}
    >
      <View style={styles.rowHeader}>
        <View style={styles.rowLabelLeft}>
          <View style={[styles.dot, { backgroundColor: segment.color }]} />
          <Text style={[styles.rowLabel, { color: textPrimary }]}>{segment.label}</Text>
          <Text style={[styles.rowCount, { color: textSecondary }]}>{segment.count} 张</Text>
        </View>
        <Text style={[styles.rowPct, { color: segment.color }]}>{segment.percent}%</Text>
      </View>

      <View
        style={[
          styles.track,
          {
            backgroundColor: isDark
              ? 'rgba(255, 255, 255, 0.06)'
              : 'rgba(13, 16, 23, 0.06)',
          },
        ]}
      >
        <Animated.View
          style={[
            styles.fill,
            fillStyle,
            { backgroundColor: segment.color },
          ]}
        />
      </View>
    </TouchableOpacity>
  );
};

/**
 * 源自参考视频 06 · Traffic Mix 动态比例占比条：
 * - 三段收藏结构（已入册 / 稀有典藏 / 待探索）数值与条宽弹簧同步平滑过渡，总和恒为 100%
 * - 点击任意一行即可直接联动下方卡册筛选
 */
export const CollectionMixBar: React.FC<CollectionMixBarProps> = ({
  totalCount,
  collectedCount,
  rareCollectedCount,
  uncollectedCount,
  onSelectFilter,
}) => {
  const { colors, isDark } = useTheme();
  const safeTotal = Math.max(1, totalCount);
  const normalCollected = Math.max(0, collectedCount - rareCollectedCount);

  const rarePct = Math.round((rareCollectedCount / safeTotal) * 100);
  const normalPct = Math.round((normalCollected / safeTotal) * 100);
  const uncollectedPct = Math.max(0, 100 - rarePct - normalPct);

  const segments: CollectionMixSegment[] = [
    {
      key: 'COLLECTED',
      label: '已入册常规',
      count: normalCollected,
      percent: normalPct,
      color: isDark ? colors.holoBlue : '#0EA5E9',
    },
    {
      key: 'RARE',
      label: '稀有典藏',
      count: rareCollectedCount,
      percent: rarePct,
      color: isDark ? colors.holoPink : '#D946EF',
    },
    {
      key: 'UNCOLLECTED',
      label: '待解锁探索',
      count: uncollectedCount,
      percent: uncollectedPct,
      color: isDark ? colors.gold : '#B88A3B',
    },
  ];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark
            ? 'rgba(17, 19, 27, 0.88)'
            : 'rgba(255, 255, 255, 0.94)',
          borderColor: colors.border,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.totalGroup}>
          <Text style={[styles.totalNum, { color: colors.textPrimary }]}>
            {collectedCount}
          </Text>
          <Text style={[styles.totalUnit, { color: colors.textSecondary }]}>
            / {totalCount} 张藏品
          </Text>
        </View>
        <View
          style={[
            styles.livePill,
            {
              backgroundColor: isDark
                ? 'rgba(124, 232, 255, 0.12)'
                : 'rgba(14, 165, 233, 0.10)',
            },
          ]}
        >
          <Text
            style={[
              styles.livePillText,
              { color: isDark ? colors.holoBlue : '#0284C7' },
            ]}
          >
            COLLECTION MIX · 100%
          </Text>
        </View>
      </View>

      <View style={styles.barsWrap}>
        {segments.map((seg, idx) => (
          <AnimatedMixRow
            key={seg.key}
            segment={seg}
            delayMs={idx * 70}
            isDark={isDark}
            textPrimary={colors.textPrimary}
            textSecondary={colors.textSecondary}
            onPress={() =>
              onSelectFilter?.(seg.key as 'COLLECTED' | 'RARE' | 'UNCOLLECTED')
            }
          />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  totalGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  totalNum: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  totalUnit: {
    fontSize: 12,
    fontWeight: '600',
  },
  livePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  livePillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  barsWrap: {
    gap: 9,
  },
  rowWrap: {
    gap: 4,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLabelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  rowLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  rowCount: {
    fontSize: 11,
    fontWeight: '500',
  },
  rowPct: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
