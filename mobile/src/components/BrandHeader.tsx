import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { DoodleCat, DoodleSparkle } from './DoodleDeco';
import { typography } from '../theme/tokens';
import { MagneticPress } from './motion/MagneticPress';

interface BrandHeaderProps {
  dateText?: string;
  onPressNotification?: () => void;
  onPressMoodTrigger?: () => void;
  hasUnreadNotifications?: boolean;
}

export const BrandHeader: React.FC<BrandHeaderProps> = ({
  dateText = '12月17日 星期四',
  onPressNotification,
  onPressMoodTrigger,
  hasUnreadNotifications = true,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme, resolvedMode } = useTheme();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 14) }]}>
      {/* 左侧：潮流藏品馆品牌标识 + 瑞士等宽编号日期 */}
      <View style={styles.leftGroup}>
        <View style={styles.titleRow}>
          <Text style={[styles.mainBrandTitle, { color: colors.textPrimary }]}>
            LIFE PACK
          </Text>
          <View
            style={[
              styles.editionBadge,
              {
                borderColor: isDark ? 'rgba(124, 232, 255, 0.35)' : 'rgba(13, 16, 23, 0.2)',
                backgroundColor: isDark ? 'rgba(124, 232, 255, 0.08)' : 'rgba(13, 16, 23, 0.05)',
              },
            ]}
          >
            <Text style={[styles.editionText, { color: isDark ? colors.holoBlue : colors.textPrimary }]}>
              S01
            </Text>
          </View>
        </View>
        <Text style={[styles.dateSubtitle, { color: colors.textSecondary }]}>
          {`VAULT // ${dateText}`}
        </Text>
      </View>

      {/* 右侧：轻心情罗盘入口 + 主题模式切换 + 通知入口 */}
      <View style={styles.rightGroup}>
        {onPressMoodTrigger && (
          <TouchableOpacity
            style={[
              styles.themePillBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onPressMoodTrigger}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          >
            <Text style={[styles.themePillLabel, { color: colors.textPrimary }]}>
              心情
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.themePillBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
          onPress={toggleTheme}
          activeOpacity={0.75}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
        >
          <View
            style={[
              styles.modeDot,
              { backgroundColor: isDark ? colors.holoBlue : colors.gold },
            ]}
          />
          <Text style={[styles.themePillLabel, { color: colors.textPrimary }]}>
            {resolvedMode === 'day' ? '浅色' : '暗色'}
          </Text>
        </TouchableOpacity>

        <MagneticPress strength={0.85}>
          <TouchableOpacity
            style={[
              styles.catWrapper,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
            onPress={onPressNotification}
            activeOpacity={0.75}
          >
            <DoodleCat size={20} color={colors.textPrimary} />
            {hasUnreadNotifications && (
              <View style={[styles.catBadgeDot, { borderColor: colors.bg, backgroundColor: colors.accent }]} />
            )}
          </TouchableOpacity>
        </MagneticPress>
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
    maxWidth: 1160,
    alignSelf: 'center',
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
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 28,
    letterSpacing: 1.8,
  },
  editionBadge: {
    marginLeft: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
  },
  editionText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  dateSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 16,
    marginTop: 2,
    letterSpacing: 1.1,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  themePillBtn: {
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
  themePillLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  catWrapper: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catBadgeDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#7CE8FF',
    borderWidth: 1.5,
  },
});
