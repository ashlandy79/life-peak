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
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { BadgeService } from '../services/BadgeService';
import { DockCoordinationService } from '../services/DockCoordinationService';
import { ElasticIndicator, type IndicatorLayoutRect } from './motion/ElasticIndicator';
import { MicroSound } from '../services/MicroSoundService';
import { SparkleGlyph } from './VideoStyleIcons';

interface TabItem {
  key: string;
  label: string;
  route: string;
}

export const TABS: TabItem[] = [
  { key: 'home', label: '今日', route: '/' },
  { key: 'album', label: '卡册', route: '/album' },
  { key: 'profile', label: '我的', route: '/profile' },
];

interface BottomTabBarProps {
  currentTab: string;
  onSelectTab: (key: string, route: string) => void;
  onPressPrimaryAction?: () => void;
}

const DOCK_EASE = Easing.bezier(0.32, 0.88, 0.28, 1);

const FloatingLabeledTabItem: React.FC<{
  tab: TabItem;
  isActive: boolean;
  isDark: boolean;
  hasBadge: boolean;
  onPress: () => void;
  onLayout?: (e: any) => void;
  renderIcon: (key: string, active: boolean) => React.ReactNode;
}> = ({ tab, isActive, isDark, hasBadge, onPress, onLayout, renderIcon }) => {
  const scale = useSharedValue(1);

  const animWrap = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withTiming(0.94, { duration: 85 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 14, stiffness: 260 });
  };

  const activeLabelColor = isDark ? '#F4F6FA' : '#0D1017';
  const inactiveLabelColor = isDark
    ? 'rgba(244, 246, 250, 0.62)'
    : 'rgba(13, 16, 23, 0.54)';

  return (
    <Animated.View onLayout={onLayout} style={[styles.tabFlex, animWrap]}>
      <TouchableOpacity
        activeOpacity={0.88}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={onPress}
        style={styles.tabTouch}
      >
        <View style={styles.iconHolder}>
          {renderIcon(tab.key, isActive)}
          {hasBadge && (
            <View
              style={[
                styles.albumBadge,
                { borderColor: isDark ? '#14161F' : '#FFFFFF' },
              ]}
            >
              <Text style={styles.albumBadgeText}>1</Text>
            </View>
          )}
        </View>

        <Text
          style={[
            styles.tabLabel,
            {
              color: isActive ? activeLabelColor : inactiveLabelColor,
              fontWeight: isActive ? '800' : '600',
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
 * 源自参考视频 05 (Dock with Action) + 03 (不压暗面板升起时底栏平滑退让)：
 * - 左侧悬浮毛玻璃胶囊放置三个带图标+文字的清晰标签（今日 / 卡册 / 我的），弹性滑块丝滑跟随
 * - 右端留出间距独立放置一枚主色圆形按钮，无论当前在哪页，轻触即回首页顶并展开今日手账/抽包面板
 * - 当任意 ScrimlessSheet 弹出时，整条底栏顺滑退让下沉，面板收回后自然归位
 */
export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  currentTab,
  onSelectTab,
  onPressPrimaryAction,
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
  const fabScale = useSharedValue(1);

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
      duration: dockHidden ? 380 : 480,
      easing: DOCK_EASE,
    });
    dockOpacity.value = withTiming(dockHidden ? 0 : 1, {
      duration: dockHidden ? 240 : 380,
    });
  }, [dockHidden]);

  const dockAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dockTranslateY.value }],
    opacity: dockOpacity.value,
  }));

  const fabAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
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
    if (typeof onSelectTab === 'function') {
      try {
        onSelectTab(key, route);
      } catch (err) {
        console.warn('[BottomTabBar] onSelectTab error:', err);
      }
    }
  };

  const renderIcon = (key: string, active: boolean) => {
    const activeIconColor = isDark ? '#F4F6FA' : '#0D1017';
    const inactiveIconColor = isDark
      ? 'rgba(244, 246, 250, 0.58)'
      : 'rgba(13, 16, 23, 0.48)';
    const iconColor = active ? activeIconColor : inactiveIconColor;
    const strokeWidth = active ? '2.15' : '1.75';

    switch (key) {
      case 'home':
        return (
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Path
              d="M12 3.2 L3 11.2 H6 V20 C6 20.6 6.4 21 7 21 H10.4 V15.4 H13.6 V21 H17 C17.6 21 18 20.6 18 20 V11.2 H21 Z"
              fill={active ? (isDark ? 'rgba(255,255,255,0.14)' : 'rgba(13,16,23,0.10)') : 'none'}
              stroke={iconColor}
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
            />
          </Svg>
        );
      case 'album':
        return (
          <Svg width={18} height={18} viewBox="0 0 24 24">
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
          <Svg width={18} height={18} viewBox="0 0 24 24">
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
        { bottom: Math.max(insets.bottom, 12) + 4 },
        dockAnimStyle,
      ]}
      pointerEvents={dockHidden ? 'none' : 'box-none'}
    >
      <View style={[styles.dockRow, isDesktop && { maxWidth: 486, width: 486 }]}>
        {/* 左端：三格带文字标签的悬浮毛玻璃胶囊 */}
        <View
          style={[
            styles.dockCapsule,
            {
              backgroundColor: isDark
                ? 'rgba(20, 22, 31, 0.88)'
                : 'rgba(255, 255, 255, 0.92)',
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.14)'
                : 'rgba(13, 16, 23, 0.09)',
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
              isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(13, 16, 23, 0.08)'
            }
            borderColor={
              isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(13, 16, 23, 0.08)'
            }
            borderRadius={23}
            iridescent
          />
          {TABS.map((tab) => (
            <FloatingLabeledTabItem
              key={tab.key}
              tab={tab}
              isActive={currentTab === tab.key}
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

        {/* 右端：独立圆形主按钮（大拇指舒适区，跨页一键回首页顶并展开今日手账/拆包面板） */}
        {onPressPrimaryAction && (
          <Animated.View style={fabAnimStyle}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPressIn={() => {
                fabScale.value = withTiming(0.91, { duration: 90 });
              }}
              onPressOut={() => {
                fabScale.value = withSpring(1, { damping: 12, stiffness: 260 });
              }}
              onPress={() => {
                MicroSound.tick();
                if (Platform.OS !== 'web') {
                  try {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  } catch {}
                }
                onPressPrimaryAction();
              }}
              style={[
                styles.primaryCircleFab,
                {
                  backgroundColor: isDark ? colors.holoBlue : '#141B2D',
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.35)'
                    : 'rgba(255, 255, 255, 0.22)',
                  shadowColor: isDark ? colors.holoBlue : '#141B2D',
                },
              ]}
              accessibilityLabel="回今日顶部并打开氛围手账与抽包面板"
            >
              <SparkleGlyph
                size={21}
                color={isDark ? '#08090D' : '#FFFFFF'}
              />
            </TouchableOpacity>
          </Animated.View>
        )}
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
  dockRow: {
    width: '92%',
    maxWidth: 388,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  dockCapsule: {
    flex: 1,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.30,
    shadowRadius: 22,
    elevation: 16,
  },
  tabFlex: {
    flex: 1,
  },
  tabTouch: {
    height: 46,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  iconHolder: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 13,
    letterSpacing: 0.3,
  },
  primaryCircleFab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.34,
    shadowRadius: 18,
    elevation: 16,
  },
  albumBadge: {
    position: 'absolute',
    top: -5,
    right: -6,
    backgroundColor: '#7CE8FF',
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
  },
  albumBadgeText: {
    color: '#08090D',
    fontSize: 8.5,
    fontWeight: '900',
  },
});
