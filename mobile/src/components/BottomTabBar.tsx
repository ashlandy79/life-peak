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
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { BadgeService } from '../services/BadgeService';
import { DockCoordinationService } from '../services/DockCoordinationService';
import { ElasticIndicator, type IndicatorLayoutRect } from './motion/ElasticIndicator';
import { MicroSound } from '../services/MicroSoundService';
import { componentSizes } from '../theme/tokens';

interface TabItem {
  key: string;
  label: string;
  route: string;
}

export const TABS: TabItem[] = [
  { key: 'home', label: '首页', route: '/' },
  { key: 'tasks', label: '任务', route: '/tasks' },
  { key: 'album', label: '卡册', route: '/album' },
  { key: 'profile', label: '我的', route: '/profile' },
];

interface BottomTabBarProps {
  currentTab: string;
  onSelectTab: (key: string, route: string) => void;
}

const DOCK_EASE = Easing.bezier(0.32, 0.88, 0.28, 1);

const DockTabItem: React.FC<{
  tab: TabItem;
  isActive: boolean;
  isDark: boolean;
  hasBadge: boolean;
  activeColor: string;
  inactiveColor: string;
  badgeBorderColor: string;
  onPress: () => void;
  onLayout?: (e: any) => void;
  renderIcon: (key: string, active: boolean) => React.ReactNode;
}> = ({
  tab,
  isActive,
  hasBadge,
  activeColor,
  inactiveColor,
  badgeBorderColor,
  onPress,
  onLayout,
  renderIcon,
}) => {
  const scale = useSharedValue(1);

  const animWrap = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View onLayout={onLayout} style={[styles.tabFlex, animWrap]}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPressIn={() => {
          scale.value = withTiming(0.94, { duration: 85 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 15, stiffness: 260 });
        }}
        onPress={onPress}
        style={styles.tabTouch}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={tab.label}
      >
        <View style={styles.iconHolder}>
          {renderIcon(tab.key, isActive)}
          {hasBadge && (
            <View style={[styles.albumBadge, { borderColor: badgeBorderColor }]}>
              <Text style={styles.albumBadgeText}>1</Text>
            </View>
          )}
        </View>

        <Text
          style={[
            styles.tabLabel,
            {
              color: isActive ? activeColor : inactiveColor,
              fontWeight: isActive ? '700' : '500',
            },
          ]}
          numberOfLines={1}
        >
          {tab.label}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

/**
 * LIFE PACK V1.0 四 Tab 悬浮底栏（首页 / 任务 / 卡册 / 我的）：
 * - 严格遵守 >= 44pt 触控热区、清晰纸张边界与低饱和选中反馈
 * - 当不压暗面板（ScrimlessSheet）升起时平滑向下退让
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
  const [dockHidden, setDockHidden] = useState(DockCoordinationService.isDockHidden());

  const dockTranslateY = useSharedValue(dockHidden ? 115 : 0);
  const dockOpacity = useSharedValue(dockHidden ? 0 : 1);

  useEffect(() => {
    const unsubBadge = BadgeService.subscribe(() => {
      setHasAlbumBadge(BadgeService.getAlbumBadge());
    });
    const unsubDock = DockCoordinationService.subscribeDockHidden((hidden) => {
      setDockHidden(hidden);
    });
    return () => {
      unsubBadge();
      unsubDock();
    };
  }, []);

  useEffect(() => {
    dockTranslateY.value = withTiming(dockHidden ? 115 : 0, {
      duration: dockHidden ? 360 : 460,
      easing: DOCK_EASE,
    });
    dockOpacity.value = withTiming(dockHidden ? 0 : 1, {
      duration: dockHidden ? 220 : 360,
    });
  }, [dockHidden]);

  const dockAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dockTranslateY.value }],
    opacity: dockOpacity.value,
  }));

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
    onSelectTab(key, route);
  };

  const renderIcon = (key: string, active: boolean) => {
    const iconColor = active ? colors.textPrimary : colors.textSecondary;
    const strokeWidth = active ? '2.1' : '1.7';

    switch (key) {
      case 'home':
        return (
          <Svg width={19} height={19} viewBox="0 0 24 24">
            <Path
              d="M12 3.2 L3 11.2 H6 V20 C6 20.6 6.4 21 7 21 H10.4 V15.4 H13.6 V21 H17 C17.6 21 18 20.6 18 20 V11.2 H21 Z"
              fill={active ? (isDark ? 'rgba(242,239,233,0.14)' : 'rgba(31,27,24,0.09)') : 'none'}
              stroke={iconColor}
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'tasks':
        return (
          <Svg width={19} height={19} viewBox="0 0 24 24">
            <Rect
              x="4.5"
              y="4"
              width="15"
              height="16.5"
              rx="3"
              fill={active ? (isDark ? 'rgba(242,239,233,0.12)' : 'rgba(31,27,24,0.07)') : 'none'}
              stroke={iconColor}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M8.5 10.2 L10.6 12.3 L15.5 7.8 M8.5 16 H14.5"
              fill="none"
              stroke={iconColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'album':
        return (
          <Svg width={19} height={19} viewBox="0 0 24 24">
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
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'profile':
        return (
          <Svg width={19} height={19} viewBox="0 0 24 24">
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
    <Animated.View
      style={[
        styles.floatingOuter,
        { bottom: Math.max(insets.bottom, 10) + 4 },
        dockAnimStyle,
      ]}
      pointerEvents={dockHidden ? 'none' : 'box-none'}
    >
      <View
        style={[
          styles.dockCapsule,
          isDesktop && { maxWidth: 460 },
          {
            backgroundColor: colors.surfaceOpaque,
            borderColor: colors.border,
          },
          Platform.OS === 'web'
            ? ({
                className: isDark
                  ? 'floating-dock-glass-dark'
                  : 'floating-dock-glass-light',
              } as any)
            : null,
        ]}
      >
        <ElasticIndicator
          layout={tabLayouts[currentTab] || null}
          backgroundColor={
            isDark ? 'rgba(242, 239, 233, 0.11)' : 'rgba(31, 27, 24, 0.07)'
          }
          borderColor={
            isDark ? 'rgba(242, 239, 233, 0.12)' : 'rgba(31, 27, 24, 0.08)'
          }
          borderRadius={22}
          iridescent={false}
        />

        {TABS.map((tab) => (
          <DockTabItem
            key={tab.key}
            tab={tab}
            isActive={currentTab === tab.key}
            isDark={isDark}
            hasBadge={tab.key === 'album' && hasAlbumBadge}
            activeColor={colors.textPrimary}
            inactiveColor={colors.textSecondary}
            badgeBorderColor={colors.surface}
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
            backdrop-filter: blur(20px) saturate(140%);
            -webkit-backdrop-filter: blur(20px) saturate(140%);
            box-shadow: 0 10px 28px rgba(8, 10, 18, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
          }
          .floating-dock-glass-light {
            backdrop-filter: blur(20px) saturate(130%);
            -webkit-backdrop-filter: blur(20px) saturate(130%);
            box-shadow: 0 10px 26px rgba(31, 27, 24, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;
          }
        `}</style>
      )}
    </Animated.View>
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
    width: '92%',
    maxWidth: 404,
    height: componentSizes.tabBarHeight,
    borderRadius: 31,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 2,
    shadowColor: '#1F1B18',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 10,
  },
  tabFlex: {
    flex: 1,
  },
  tabTouch: {
    minHeight: 48,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 4,
  },
  iconHolder: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
    letterSpacing: 0.2,
  },
  albumBadge: {
    position: 'absolute',
    top: -4,
    right: -7,
    backgroundColor: '#5C9BB5',
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
  },
  albumBadgeText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '800',
  },
});
