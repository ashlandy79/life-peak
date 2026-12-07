import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  useWindowDimensions as useRNWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { BadgeService } from '../services/BadgeService';
import { ElasticIndicator, type IndicatorLayoutRect } from './motion/ElasticIndicator';
import { MicroSound } from '../services/MicroSoundService';

interface TabItem {
  key: string;
  label: string;
  route: string;
}

export const TABS: TabItem[] = [
  { key: 'home', label: '首页', route: '/' },
  { key: 'album', label: '卡册', route: '/album' },
  { key: 'profile', label: '我的', route: '/profile' },
];

interface BottomTabBarProps {
  currentTab: string;
  onSelectTab: (key: string, route: string) => void;
}

const FloatingTabPillItem: React.FC<{
  tab: TabItem;
  isActive: boolean;
  isDesktop: boolean;
  isDark: boolean;
  hasBadge: boolean;
  onPress: () => void;
  onLayout?: (e: any) => void;
  renderIcon: (key: string, active: boolean) => React.ReactNode;
}> = ({ tab, isActive, isDesktop, isDark, hasBadge, onPress, onLayout, renderIcon }) => {
  const showLabel = isDesktop || isActive;
  const scale = useSharedValue(1);
  const labelOpacity = useSharedValue(showLabel ? 1 : 0);

  useEffect(() => {
    labelOpacity.value = withTiming(showLabel ? 1 : 0, { duration: 180 });
  }, [showLabel]);

  const animWrap = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const labelAnim = useAnimatedStyle(() => ({
    opacity: labelOpacity.value,
  }));

  const handlePressIn = () => {
    scale.value = withTiming(0.94, { duration: 90 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 14, stiffness: 260 });
  };

  const activePillBg = isDark
    ? 'rgba(255, 255, 255, 0.10)'
    : 'rgba(13, 16, 23, 0.08)';
  const inactiveCircleBg = isDark
    ? 'rgba(255, 255, 255, 0.055)'
    : 'rgba(13, 16, 23, 0.045)';
  const activeCircleBg = isDark ? '#F4F6FA' : '#0D1017';
  const activeLabelColor = isDark ? '#F4F6FA' : '#0D1017';

  const inactiveLabelColor = isDark
    ? 'rgba(244, 246, 250, 0.72)'
    : 'rgba(13, 16, 23, 0.65)';

  return (
    <Animated.View
      onLayout={onLayout}
      style={[
        animWrap,
        isDesktop ? { flex: 1 } : isActive ? styles.activeFlex : styles.inactiveFlex,
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
        style={[
          styles.tabTouchBase,
          showLabel
            ? [
                styles.activePill,
                isDesktop && !isActive && { justifyContent: 'center', paddingRight: 12 },
                {
                  backgroundColor: isActive
                    ? 'transparent'
                    : isDesktop
                    ? 'transparent'
                    : inactiveCircleBg,
                  borderColor: 'transparent',
                },
              ]
            : [
                styles.inactiveCircle,
                {
                  backgroundColor: inactiveCircleBg,
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(13, 16, 23, 0.06)',
                },
              ],
        ]}
      >
        <View
          style={[
            styles.iconCircle,
            isActive && {
              backgroundColor: activeCircleBg,
              shadowColor: isDark ? '#FFFFFF' : '#0D1017',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: isDark ? 0.28 : 0.18,
              shadowRadius: 8,
              elevation: 4,
            },
          ]}
        >
          {renderIcon(tab.key, isActive)}
          {hasBadge && (
            <View
              style={[
                styles.albumBadge,
                { borderColor: isActive ? activeCircleBg : isDark ? '#14161F' : '#FFFFFF' },
              ]}
            >
              <Text style={styles.albumBadgeText}>1</Text>
            </View>
          )}
        </View>

        {showLabel && (
          <Animated.Text
            style={[
              styles.activeLabel,
              { color: isActive ? activeLabelColor : inactiveLabelColor },
              labelAnim,
            ]}
            numberOfLines={1}
          >
            {tab.label}
          </Animated.Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

/**
 * 图 1 同款：暗夜潮玩悬浮毛玻璃展开胶囊导航栏
 * - 脱离底边悬浮，毛玻璃通透质感 + 1px 冰霜微光描边
 * - 激活项展开为「纯白圆底图标 + 文字胶囊」，未激活项收拢为极简玻璃圆环按钮
 */
export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  currentTab,
  onSelectTab,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useRNWindowDimensions();
  const isDesktop = windowWidth >= 960;
  const { colors, isDark } = useTheme();
  const [hasAlbumBadge, setHasAlbumBadge] = useState(BadgeService.getAlbumBadge());
  const [tabLayouts, setTabLayouts] = useState<Record<string, IndicatorLayoutRect>>({});

  useEffect(() => {
    return BadgeService.subscribe(() => {
      setHasAlbumBadge(BadgeService.getAlbumBadge());
    });
  }, []);

  const handlePressTab = (key: string, route: string) => {
    MicroSound.tick();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.selectionAsync();
      } catch {}
    }
    if (key === 'album') {
      setTimeout(() => {
        BadgeService.setAlbumBadge(false);
      }, 50);
    }
    if (typeof onSelectTab === 'function') {
      try {
        onSelectTab(key, route);
      } catch (err) {
        console.warn('[BottomTabBar] onSelectTab error:', err);
      }
    }
  };

  const renderIcon = (key: string, active: boolean) => {
    // 激活态反转高对比（暗展柜：白圆黑标；画廊：黑圆白标）
    const activeIconColor = isDark ? '#08090D' : '#F4F6FA';
    const inactiveIconColor = isDark ? 'rgba(244, 246, 250, 0.72)' : colors.textSecondary;
    const iconColor = active ? activeIconColor : inactiveIconColor;
    const strokeWidth = active ? '2.2' : '1.75';

    switch (key) {
      case 'home':
        return (
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path
              d="M12 3.2 L3 11.2 H6 V20 C6 20.6 6.4 21 7 21 H10.4 V15.4 H13.6 V21 H17 C17.6 21 18 20.6 18 20 V11.2 H21 Z"
              fill={active ? 'rgba(8, 9, 13, 0.10)' : 'none'}
              stroke={iconColor}
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'album':
        return (
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Path
              d="M6.5 3 H19.5 V21 H6.5 C5.1 21 4 19.9 4 18.5 V5.5 C4 4.1 5.1 3 6.5 3 Z"
              fill="none"
              stroke={iconColor}
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
            />
            <Path
              d="M11 6 V11 L13.2 9.4 L15.4 11 V6"
              fill={active ? iconColor : 'none'}
              stroke={iconColor}
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'profile':
        return (
          <Svg width={20} height={20} viewBox="0 0 24 24">
            <Circle
              cx="12"
              cy="8.2"
              r="3.8"
              fill="none"
              stroke={iconColor}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M5 19.8 C5 16.2 8.1 14 12 14 C15.9 14 19 16.2 19 19.8"
              fill="none"
              stroke={iconColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );
      default:
        return null;
    }
  };

  return (
    <View
      style={[
        styles.floatingOuter,
        { bottom: Math.max(insets.bottom, 12) + 4 },
      ]}
      pointerEvents="box-none"
    >
      <View
        style={[
          styles.dockCapsule,
          isDesktop && { maxWidth: 460, width: 460 },
          {
            backgroundColor: isDark
              ? 'rgba(20, 22, 31, 0.80)'
              : 'rgba(255, 255, 255, 0.84)',
            borderColor: isDark
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(13, 16, 23, 0.10)',
          },
          Platform.OS === 'web'
            ? ({ className: isDark ? 'floating-dock-glass-dark' : 'floating-dock-glass-light' } as any)
            : null,
        ]}
      >
        <ElasticIndicator
          layout={tabLayouts[currentTab] || null}
          backgroundColor={
            isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(13, 16, 23, 0.08)'
          }
          borderColor={
            isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(13, 16, 23, 0.10)'
          }
          borderRadius={24}
          iridescent
        />
        {TABS.map((tab) => (
          <FloatingTabPillItem
            key={tab.key}
            tab={tab}
            isActive={currentTab === tab.key}
            isDesktop={isDesktop}
            isDark={isDark}
            hasBadge={tab.key === 'album' && hasAlbumBadge}
            onPress={() => handlePressTab(tab.key, tab.route)}
            onLayout={(e) => {
              const rect = e.nativeEvent.layout;
              setTabLayouts((prev) => {
                const cur = prev[tab.key];
                if (
                  cur &&
                  Math.abs(cur.x - rect.x) < 0.5 &&
                  Math.abs(cur.width - rect.width) < 0.5 &&
                  Math.abs(cur.y - rect.y) < 0.5
                ) {
                  return prev;
                }
                return { ...prev, [tab.key]: rect };
              });
            }}
            renderIcon={renderIcon}
          />
        ))}
      </View>

      {Platform.OS === 'web' && (
        <style>{`
          .floating-dock-glass-dark {
            backdrop-filter: blur(24px) saturate(180%);
            -webkit-backdrop-filter: blur(24px) saturate(180%);
            box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.16) !important;
          }
          .floating-dock-glass-light {
            backdrop-filter: blur(24px) saturate(160%);
            -webkit-backdrop-filter: blur(24px) saturate(160%);
            box-shadow: 0 12px 30px rgba(13, 16, 23, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;
          }
        `}</style>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  floatingOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 60,
  },
  dockCapsule: {
    width: '86%',
    maxWidth: 332,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    gap: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.38,
    shadowRadius: 22,
    elevation: 16,
  },
  activeFlex: {
    flex: 1.75,
  },
  inactiveFlex: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabTouchBase: {
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  activePill: {
    paddingLeft: 4,
    paddingRight: 16,
    gap: 10,
  },
  inactiveCircle: {
    width: 48,
    justifyContent: 'center',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  albumBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#7CE8FF',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
  },
  albumBadgeText: {
    color: '#08090D',
    fontSize: 9,
    fontWeight: '900',
  },
});
