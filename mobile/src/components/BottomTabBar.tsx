import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  useWindowDimensions as useRNWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { BadgeService } from '../services/BadgeService';
import { DockCoordinationService } from '../services/DockCoordinationService';
import { ElasticIndicator, type IndicatorLayoutRect } from './motion/ElasticIndicator';
import { MicroSound } from '../services/MicroSoundService';

interface TabItem {
  key: string;
  label: string;
  route: string;
}

export const TABS: TabItem[] = [
  { key: 'home', label: '今日', route: '/' },
  { key: 'album', label: '护照', route: '/album' },
  { key: 'camera', label: '拍照', route: '/camera' },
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
  return (
    <View onLayout={onLayout} style={styles.tabFlex}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.tabTouch,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
          pressed && { opacity: 0.72, transform: [{ scale: 0.96 }] },
        ]}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={tab.label}
      >
        <View style={styles.iconHolder}>
          {renderIcon(tab.key, isActive)}
          {hasBadge && (
            <View style={[styles.albumBadge, { borderColor: badgeBorderColor }]} />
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
      </Pressable>
    </View>
  );
};

/**
 * LIFE PACK V2.1 极简对称三 Tab 悬浮毛玻璃胶囊底栏（今日 / 卡册 / 我的）：
 * - 对称留白设计，移除右侧圆形按钮与多余功能入口
 * - 与 ScrimlessSheet 联动：面板升起时底栏平滑下沉退让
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
      duration: dockHidden ? 320 : 420,
      easing: DOCK_EASE,
    });
    dockOpacity.value = withTiming(dockHidden ? 0 : 1, {
      duration: dockHidden ? 200 : 320,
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
    const strokeWidth = active ? '2.0' : '1.6';

    switch (key) {
      case 'home':
        return (
          <Svg width={19} height={19} viewBox="0 0 24 24">
            <Rect
              x="5"
              y="3.5"
              width="14"
              height="17"
              rx="2.6"
              fill={active ? (isDark ? 'rgba(244,242,236,0.14)' : 'rgba(24,24,27,0.08)') : 'none'}
              stroke={iconColor}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M5 8.5 H19"
              stroke={iconColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        );
      case 'album':
        return (
          <Svg width={19} height={19} viewBox="0 0 24 24">
            <Rect
              x="5"
              y="3.2"
              width="14"
              height="17.6"
              rx="2.6"
              fill={active ? (isDark ? 'rgba(244,242,236,0.14)' : 'rgba(24,24,27,0.08)') : 'none'}
              stroke={iconColor}
              strokeWidth={strokeWidth}
            />
            <Circle
              cx="12"
              cy="12"
              r="3.2"
              fill="none"
              stroke={iconColor}
              strokeWidth={strokeWidth}
            />
          </Svg>
        );
      case 'camera':
        return (
          <Svg width={19} height={19} viewBox="0 0 24 24">
            <Path
              d="M4.2 8.8 C4.2 7.6 5.1 6.8 6.2 6.8 H8.2 L9.5 4.8 H14.5 L15.8 6.8 H17.8 C18.9 6.8 19.8 7.6 19.8 8.8 V17.4 C19.8 18.5 18.9 19.4 17.8 19.4 H6.2 C5.1 19.4 4.2 18.5 4.2 17.4 Z"
              fill={active ? (isDark ? 'rgba(244,242,236,0.14)' : 'rgba(24,24,27,0.08)') : 'none'}
              stroke={iconColor}
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
            />
            <Circle
              cx="12"
              cy="13"
              r="3.1"
              fill="none"
              stroke={iconColor}
              strokeWidth={strokeWidth}
            />
          </Svg>
        );
      case 'profile':
        return (
          <Svg width={19} height={19} viewBox="0 0 24 24">
            <Circle
              cx="12"
              cy="8.2"
              r="3.6"
              fill={active ? (isDark ? 'rgba(244,242,236,0.14)' : 'rgba(24,24,27,0.08)') : 'none'}
              stroke={iconColor}
              strokeWidth={strokeWidth}
            />
            <Path
              d="M5.2 19.6 C5.2 16.2 8.2 14.2 12 14.2 C15.8 14.2 18.8 16.2 18.8 19.6"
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
        { bottom: Math.max(insets.bottom, 12) + 4 },
        dockAnimStyle,
        Platform.OS === 'web' ? ({ pointerEvents: 'none' } as any) : null,
      ]}
      pointerEvents={dockHidden ? 'none' : 'box-none'}
    >
      <View
        pointerEvents={dockHidden ? 'none' : 'auto'}
        style={[
          styles.dockCapsule,
          isDesktop && { maxWidth: 340 },
          {
            backgroundColor: colors.surfaceOpaque,
            borderColor: colors.border,
          },
          Platform.OS === 'web'
            ? ({
                pointerEvents: dockHidden ? 'none' : 'auto',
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
            isDark ? 'rgba(244, 242, 236, 0.11)' : 'rgba(24, 24, 27, 0.065)'
          }
          borderColor={
            isDark ? 'rgba(244, 242, 236, 0.10)' : 'rgba(24, 24, 27, 0.05)'
          }
          borderRadius={24}
          iridescent={false}
          style={{ zIndex: 1 }}
        />

        {TABS.map((tab) => (
          <DockTabItem
            key={tab.key}
            tab={tab}
            isActive={currentTab === tab.key}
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
            backdrop-filter: blur(24px) saturate(140%);
            -webkit-backdrop-filter: blur(24px) saturate(140%);
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
          }
          .floating-dock-glass-light {
            backdrop-filter: blur(24px) saturate(135%);
            -webkit-backdrop-filter: blur(24px) saturate(135%);
            box-shadow: 0 10px 28px rgba(24, 24, 27, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.92) !important;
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
    width: '86%',
    maxWidth: 356,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 2,
    shadowColor: '#18181B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  tabFlex: {
    flex: 1,
    zIndex: 4,
  },
  tabTouch: {
    minHeight: 48,
    borderRadius: 24,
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
    fontSize: 10.5,
    letterSpacing: 0.2,
  },
  albumBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    backgroundColor: '#C17D38',
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
});
