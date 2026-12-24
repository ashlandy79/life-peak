import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';

interface BrandHeaderProps {
  dateText?: string;
  onPressNotification?: () => void;
  hasUnreadNotifications?: boolean;
}

/**
 * LIFE PACK V2.1 极简画廊风顶栏：
 * 左侧干净的品牌字标 + 日期；右侧极克制的昼夜切换与一封来信入口。
 */
export const BrandHeader: React.FC<BrandHeaderProps> = ({
  dateText,
  onPressNotification,
  hasUnreadNotifications = false,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme, resolvedMode } = useTheme();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 14) }]}>
      <View style={styles.leftGroup}>
        <Text style={[styles.mainBrandTitle, { color: colors.textPrimary }]}>
          LIFE PACK
        </Text>
        {dateText ? (
          <Text style={[styles.dateSubtitle, { color: colors.textMuted }]}>
            {dateText}
          </Text>
        ) : null}
      </View>

      <View style={styles.rightGroup}>
        <TouchableOpacity
          style={[
            styles.iconPill,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
          onPress={toggleTheme}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          accessibilityLabel="切换昼夜模式"
        >
          <View
            style={[
              styles.modeDot,
              { backgroundColor: isDark ? '#7EB4D4' : '#B38544' },
            ]}
          />
          <Text style={[styles.modeLabel, { color: colors.textSecondary }]}>
            {resolvedMode === 'day' ? '日间' : '夜间'}
          </Text>
        </TouchableOpacity>

        {onPressNotification && (
          <TouchableOpacity
            style={[
              styles.letterBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onPressNotification}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="致认真生活的你"
          >
            <Svg width={16} height={16} viewBox="0 0 24 24">
              <Rect
                x="3"
                y="5"
                width="18"
                height="14"
                rx="2.5"
                fill="none"
                stroke={colors.textPrimary}
                strokeWidth="1.7"
              />
              <Path
                d="M4.2 6.8 L12 12.6 L19.8 6.8"
                fill="none"
                stroke={colors.textPrimary}
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
            {hasUnreadNotifications && (
              <View style={[styles.unreadDot, { borderColor: colors.bg }]} />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingBottom: 8,
    zIndex: 20,
  },
  leftGroup: {
    justifyContent: 'center',
    gap: 2,
  },
  mainBrandTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  dateSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
  },
  modeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  modeLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  letterBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#C17D38',
    borderWidth: 1.5,
  },
});
