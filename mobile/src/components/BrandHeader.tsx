import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { DoodleCat, DoodleSparkle } from './DoodleDeco';
import { typography } from '../theme/tokens';

interface BrandHeaderProps {
  dateText?: string;
  onPressNotification?: () => void;
  hasUnreadNotifications?: boolean;
}

export const BrandHeader: React.FC<BrandHeaderProps> = ({
  dateText = '10月27日 星期二',
  onPressNotification,
  hasUnreadNotifications = true,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme, themeMode } = useTheme();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 14) }]}>
      {/* 左侧：品牌大标题 + 日期排版 (符合图3规范) */}
      <View style={styles.leftGroup}>
        <View style={styles.titleRow}>
          <Text style={[styles.mainBrandTitle, { color: colors.textPrimary }]}>
            LIFE PACK
          </Text>
          <Text style={[styles.titleSparkle, { color: colors.gold }]}>
            ✦
          </Text>
        </View>
        <Text style={[styles.dateSubtitle, { color: colors.textSecondary }]}>
          {dateText}
        </Text>
      </View>

      {/* 右侧：主题切换药丸 + 手绘小猫 + 通知 */}
      <View style={styles.rightGroup}>
        {/* 一键切换白天/黑夜主题 (32px 胶囊，触控区域 >= 44px) */}
        <TouchableOpacity
          style={[
            styles.themePillBtn,
            {
              backgroundColor: isDark ? 'rgba(16, 38, 64, 0.78)' : 'rgba(255, 253, 247, 0.88)',
              borderColor: colors.border,
            },
          ]}
          onPress={toggleTheme}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
        >
          <Text style={styles.themePillIcon}>
            {themeMode === 'day' ? '☀️' : '🌙'}
          </Text>
          <Text style={[styles.themePillLabel, { color: colors.textPrimary }]}>
            {themeMode === 'day' ? '白天' : '黑夜'}
          </Text>
        </TouchableOpacity>

        {/* 手绘小猫涂鸦 */}
        <View style={styles.catWrapper}>
          <DoodleCat size={24} color={colors.textPrimary} />
          {hasUnreadNotifications && (
            <View style={[styles.catBadgeDot, { borderColor: isDark ? '#061326' : '#F8F2E8' }]} />
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
    backgroundColor: 'transparent',
    zIndex: 20,
  },
  leftGroup: {
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mainBrandTitle: {
    fontSize: typography.pageTitle.fontSize,
    fontWeight: '700',
    lineHeight: typography.pageTitle.lineHeight,
    letterSpacing: 0.5,
  },
  titleSparkle: {
    fontSize: 16,
    marginLeft: 6,
  },
  dateSubtitle: {
    fontSize: typography.caption.fontSize,
    fontWeight: '400',
    lineHeight: typography.caption.lineHeight,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  themePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1,
    gap: 4,
  },
  themePillIcon: {
    fontSize: 13,
  },
  themePillLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  catWrapper: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catBadgeDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
  },
});
