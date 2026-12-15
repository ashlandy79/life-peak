import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  withRepeat,
  interpolate,
  Extrapolation,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { MOCK_USER } from '../data/mockUser';
import {
  IP_COMPANIONS,
  IpMascotSticker,
  LifeStickerSvg,
  getIpCompanion,
  getLifeStickerMeta,
  type IpCompanionId,
  type LifeStickerId,
} from './LifeStickerArt';
import {
  WeatherGlyph,
  ArrowRightGlyph,
  GridAppsGlyph,
  PlusGlyph,
  PenEditGlyph,
  SparkleGlyph,
} from './VideoStyleIcons';
import {
  formatIsoDate,
  formatChineseDateLabel,
  type DailyJournalEntry,
} from '../services/DailyJournalService';
import { getTodayIsoDate, mapScoreToMoodMeta } from '../services/ContextDrawEngine';
import type { WeatherType } from '../types/card';
import { MicroSound } from '../services/MicroSoundService';

export const HERO_EXPANDED_HEIGHT = 258;
export const HERO_COLLAPSED_HEIGHT = 112;
export const HERO_COLLAPSE_DISTANCE = HERO_EXPANDED_HEIGHT - HERO_COLLAPSED_HEIGHT; // 146px
export const STATS_CARD_HEIGHT = 64;
export const STATS_OVERLAP_OFFSET = 28; // 上移将近半个卡高，压住头图下沿

const WEATHER_DISPLAY: Record<WeatherType, { en: string; cn: string }> = {
  sunny: { en: 'SUNNY', cn: '晴朗' },
  cloudy: { en: 'CLOUDY', cn: '多云' },
  rainy: { en: 'RAINY', cn: '落雨' },
  windy: { en: 'WINDY', cn: '微风' },
  snowy: { en: 'SNOWY', cn: '清雪' },
  any: { en: 'CLEAR', cn: '微光' },
};

const MOOD_EN_DISPLAY: Record<string, string> = {
  happy: 'BRIGHT',
  curious: 'CURIOUS',
  calm: 'CALM',
  tired: 'SLEEPY',
  anxious: 'TENDER',
  bored: 'DREAMY',
};

/**
 * 源自参考视频 02 · Linked Headline（700ms 单行向下滑出、新字从下顶上）：
 * 仅在绑定文字变化时触发动画，其余行与右侧 IP 模切贴纸保持绝对静止
 */
const LinkedHeadlineLine: React.FC<{
  text: string;
  color: string;
  fontSize?: number;
  tiltDeg?: string;
}> = ({ text, color, fontSize = 27, tiltDeg = '-2.2deg' }) => {
  const [displayed, setDisplayed] = useState(text);
  const prevRef = useRef(text);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (prevRef.current === text) return;
    prevRef.current = text;
    // 严格对齐视频 02：旧字向下滑出 (240ms) → 切换文本 → 新字从下面顶上来 (460ms)，总计 700ms
    translateY.value = withSequence(
      withTiming(28, { duration: 240, easing: Easing.in(Easing.cubic) }),
      withTiming(30, { duration: 0 }),
      withTiming(0, { duration: 460, easing: Easing.bezier(0.22, 1, 0.36, 1) })
    );
    opacity.value = withSequence(
      withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 25 }),
      withTiming(1, { duration: 455, easing: Easing.out(Easing.cubic) })
    );
    const swapTimer = setTimeout(() => {
      setDisplayed(text);
    }, 242);
    return () => clearTimeout(swapTimer);
  }, [text]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <View style={[styles.headlineLineClip, { height: Math.round(fontSize * 1.18) }]}>
      <Animated.Text
        style={[
          styles.headlineLineText,
          {
            color,
            fontSize,
            lineHeight: Math.round(fontSize * 1.12),
            transform: [{ rotate: tiltDeg }],
          },
          animStyle,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {displayed}
      </Animated.Text>
    </View>
  );
};

export interface CollapsingMoodHeroProps {
  /** 滚动偏移量（移动端传入以驱动头图折叠 + 数字卡吸顶；桌面端可传静态 0） */
  scrollY: SharedValue<number>;
  /** 是否以固定顶部叠层渲染（移动端开启） */
  pinnedMode?: boolean;
  /** 当前展示日期的日志对象 */
  activeIsoDate: string;
  activeEntry?: DailyJournalEntry | null;
  /** 统计三格数值 */
  collectedCount: number;
  streakDays: number;
  tasksDone: number;
  tasksTotal: number;
  /** 是否有未读玩家信件 */
  hasUnreadLetter?: boolean;
  onPressHero: () => void;
  onPressQuickDraw: () => void;
  onPressAvatar: () => void;
  onPressMenuLetter: () => void;
  onCycleCompanion: () => void;
  onPressStatsCards?: () => void;
}

/**
 * 源自参考视频 01 (数字卡压住头图 + 上滑折叠吸顶) + 02 (三行联动大标题)：
 * - 整幅柔彩插画/暗夜星云头图 + LIFE PACK 官方 IP 白边模切贴纸 + 漂浮小贴纸
 * - 左上角头像与星座铭牌、顶部中置 IP 守护切换胶囊、右上角主题切换 + 信件圆钮
 * - 底部三格统计数字卡（已藏卡片 / 连续天数 / 今日小事 + 圆形 → 拆包按钮）上移压住头图下沿
 * - 页面上滑时，头图平滑收起至紧凑标题，数字统计卡稳稳停驻顶部，下方卡片流从其背后滑过
 */
export const CollapsingMoodHero: React.FC<CollapsingMoodHeroProps> = ({
  scrollY,
  pinnedMode = true,
  activeIsoDate,
  activeEntry,
  collectedCount,
  streakDays,
  tasksDone,
  tasksTotal,
  hasUnreadLetter = false,
  onPressHero,
  onPressQuickDraw,
  onPressAvatar,
  onPressMenuLetter,
  onCycleCompanion,
  onPressStatsCards,
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleTheme, themeMode } = useTheme();
  const topInset = pinnedMode ? Math.max(insets.top, 12) : 12;

  const moodScore = activeEntry?.moodScore ?? 54;
  const moodMeta = mapScoreToMoodMeta(moodScore);
  const weatherKey: WeatherType = activeEntry?.weather || 'cloudy';
  const weatherMeta = WEATHER_DISPLAY[weatherKey] || WEATHER_DISPLAY.cloudy;
  const companion = getIpCompanion(activeEntry?.companionId || 'lanmei');
  const miniStickerId: LifeStickerId =
    activeEntry?.stickerId || companion.defaultMiniSticker;
  const dateInfo = formatChineseDateLabel(activeIsoDate);

  // 漂浮小贴纸极轻微呼吸浮动
  const floatSV = useSharedValue(0);
  useEffect(() => {
    floatSV.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 2200, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
  }, []);

  const heroBgStyle = useAnimatedStyle(() => {
    if (!pinnedMode) {
      return { height: HERO_EXPANDED_HEIGHT + topInset };
    }
    const h = interpolate(
      scrollY.value,
      [0, HERO_COLLAPSE_DISTANCE],
      [HERO_EXPANDED_HEIGHT + topInset, HERO_COLLAPSED_HEIGHT + topInset],
      Extrapolation.CLAMP
    );
    return { height: h };
  });

  const headlineBlockStyle = useAnimatedStyle(() => {
    if (!pinnedMode) return {};
    const scale = interpolate(
      scrollY.value,
      [0, HERO_COLLAPSE_DISTANCE],
      [1, 0.72],
      Extrapolation.CLAMP
    );
    const ty = interpolate(
      scrollY.value,
      [0, HERO_COLLAPSE_DISTANCE],
      [0, -18],
      Extrapolation.CLAMP
    );
    const tx = interpolate(
      scrollY.value,
      [0, HERO_COLLAPSE_DISTANCE],
      [0, -14],
      Extrapolation.CLAMP
    );
    return {
      transform: [{ translateY: ty }, { translateX: tx }, { scale }],
    };
  });

  const fadeOutOnCollapseStyle = useAnimatedStyle(() => {
    if (!pinnedMode) return { opacity: 1 };
    const op = interpolate(
      scrollY.value,
      [0, HERO_COLLAPSE_DISTANCE * 0.55],
      [1, 0],
      Extrapolation.CLAMP
    );
    return { opacity: op };
  });

  const mascotAnimStyle = useAnimatedStyle(() => {
    const scale = pinnedMode
      ? interpolate(
          scrollY.value,
          [0, HERO_COLLAPSE_DISTANCE],
          [1, 0.52],
          Extrapolation.CLAMP
        )
      : 1;
    const ty = pinnedMode
      ? interpolate(
          scrollY.value,
          [0, HERO_COLLAPSE_DISTANCE],
          [0, -28],
          Extrapolation.CLAMP
        )
      : 0;
    const tx = pinnedMode
      ? interpolate(
          scrollY.value,
          [0, HERO_COLLAPSE_DISTANCE],
          [0, 14],
          Extrapolation.CLAMP
        )
      : 0;
    return {
      transform: [
        { translateY: ty },
        { translateX: tx },
        { scale },
        { rotate: '3deg' },
      ],
    };
  });

  const miniStickerAnimStyle = useAnimatedStyle(() => {
    const op = pinnedMode
      ? interpolate(
          scrollY.value,
          [0, HERO_COLLAPSE_DISTANCE * 0.45],
          [1, 0],
          Extrapolation.CLAMP
        )
      : 1;
    return {
      opacity: op,
      transform: [{ translateY: floatSV.value }, { rotate: '-8deg' }],
    };
  });

  const stickyShadowStyle = useAnimatedStyle(() => {
    if (!pinnedMode) return {};
    const shadowOpacity = interpolate(
      scrollY.value,
      [0, HERO_COLLAPSE_DISTANCE],
      [0.14, 0.28],
      Extrapolation.CLAMP
    );
    return { shadowOpacity };
  });

  const heroBgColor = isDark ? companion.heroDarkBg : companion.heroLightBg;
  const heroBlobColor = isDark ? companion.heroDarkBlob : companion.heroLightBlob;
  const line1Text = `${MOOD_EN_DISPLAY[moodMeta.mood] || 'CALM'}`;
  const line2Text = `${weatherMeta.en}`;
  const line3Text = dateInfo.weekdayEn;

  const line1Color = isDark ? moodMeta.blobSecondary : companion.accent;
  const line2Color = isDark ? '#F4F6FA' : '#141B2D';
  const line3Color = isDark ? 'rgba(244, 246, 250, 0.90)' : '#141B2D';

  return (
    <View
      style={[
        pinnedMode ? styles.pinnedWrapper : styles.staticWrapper,
      ]}
      pointerEvents="box-none"
    >
      {/* 1. 整幅柔彩插画/暗夜星云头图（随上滑顺滑折叠） */}
      <Animated.View
        style={[
          styles.heroBanner,
          !pinnedMode && styles.heroBannerRounded,
          {
            backgroundColor: heroBgColor,
            paddingTop: topInset,
          },
          heroBgStyle,
        ]}
      >
        {/* 柔和装饰色块 + 纸艺柔光云瓣 */}
        <View
          pointerEvents="none"
          style={[
            styles.blobRight,
            { backgroundColor: heroBlobColor, opacity: isDark ? 0.55 : 0.85 },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.blobBottomLeft,
            {
              backgroundColor: isDark
                ? 'rgba(124, 232, 255, 0.14)'
                : 'rgba(255, 255, 255, 0.65)',
            },
          ]}
        />

        {/* 顶部功能胶囊行：左头像 / 中间守护IP切换 / 右侧画廊切换+信件圆钮 */}
        <View style={styles.topControlRow}>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => {
              MicroSound.tick();
              onPressAvatar();
            }}
            style={[
              styles.avatarCircle,
              {
                borderColor: isDark ? 'rgba(255,255,255,0.42)' : '#FFFFFF',
                backgroundColor: isDark ? '#1A2033' : '#FFFFFF',
              },
            ]}
          >
            <Image
              source={MOCK_USER.avatar}
              style={styles.avatarImg}
              contentFit="cover"
            />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => {
              MicroSound.tick();
              onCycleCompanion();
            }}
            style={[
              styles.companionPill,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.12)'
                  : 'rgba(255, 255, 255, 0.82)',
                borderColor: isDark
                  ? 'rgba(255, 255, 255, 0.22)'
                  : 'rgba(20, 27, 45, 0.08)',
              },
            ]}
          >
            <IpMascotSticker companionId={companion.id} size={24} />
            <Text
              style={[
                styles.companionPillText,
                { color: isDark ? '#F4F6FA' : '#141B2D' },
              ]}
            >
              {`${companion.name} · LIFE PACK`}
            </Text>
          </TouchableOpacity>

          <View style={styles.topRightActions}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                MicroSound.tick();
                toggleTheme();
              }}
              style={[
                styles.themeMiniPill,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.12)'
                    : 'rgba(255, 255, 255, 0.82)',
                },
              ]}
            >
              <View
                style={[
                  styles.themeDot,
                  { backgroundColor: isDark ? colors.holoBlue : colors.gold },
                ]}
              />
              <Text
                style={[
                  styles.themeMiniText,
                  { color: isDark ? '#F4F6FA' : '#141B2D' },
                ]}
              >
                {themeMode === 'day' ? '画廊' : '暗展'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                MicroSound.tick();
                onPressMenuLetter();
              }}
              style={[
                styles.menuCircleBtn,
                { backgroundColor: isDark ? '#F4F6FA' : '#141B2D' },
              ]}
            >
              <GridAppsGlyph
                size={16}
                color={isDark ? '#0D1017' : '#FFFFFF'}
              />
              {hasUnreadLetter && <View style={styles.unreadDot} />}
            </TouchableOpacity>
          </View>
        </View>

        {/* 中部主体：左侧三行联动大标题 + 右侧官方 IP 模切贴纸与生活小贴纸 */}
        <TouchableOpacity
          activeOpacity={0.94}
          onPress={() => {
            MicroSound.tick();
            onPressHero();
          }}
          style={styles.heroBodyRow}
        >
          <Animated.View style={[styles.headlineCol, headlineBlockStyle]}>
            <Animated.Text
              style={[
                styles.scriptEyebrow,
                { color: isDark ? 'rgba(244,246,250,0.78)' : '#3B5998' },
                fadeOutOnCollapseStyle,
              ]}
            >
              Dear life pack,
            </Animated.Text>

            <LinkedHeadlineLine text={line1Text} color={line1Color} fontSize={27} />
            <LinkedHeadlineLine text={line2Text} color={line2Color} fontSize={26} />
            <LinkedHeadlineLine text={line3Text} color={line3Color} fontSize={25} />

            <Animated.Text
              style={[
                styles.heroSubtitle,
                {
                  color: isDark
                    ? 'rgba(244, 246, 250, 0.68)'
                    : 'rgba(20, 27, 45, 0.66)',
                },
                fadeOutOnCollapseStyle,
              ]}
              numberOfLines={2}
            >
              {`${dateInfo.isToday ? '今天' : '回望'} · ${dateInfo.monthDay}${dateInfo.weekdayCn}，${moodMeta.label} · ${weatherMeta.cn}，点此调频或换贴纸。`}
            </Animated.Text>
          </Animated.View>

          {/* 右侧：漂浮生活小贴纸 + 官方 IP 透明白边大贴纸 */}
          <View style={styles.mascotStage} pointerEvents="none">
            <Animated.View style={[styles.floatingMiniSticker, miniStickerAnimStyle]}>
              <LifeStickerSvg stickerId={miniStickerId} size={46} />
            </Animated.View>
            <Animated.View style={[styles.mascotHolder, mascotAnimStyle]}>
              <IpMascotSticker companionId={companion.id} size={136} />
            </Animated.View>
          </View>
        </TouchableOpacity>
      </Animated.View>

      {/* 2. 源自参考视频 01 · 三格数字统计卡上移半个卡高压住头图下沿，滚动时吸顶不走 */}
      <Animated.View
        style={[
          styles.overlapStatsCard,
          {
            backgroundColor: isDark
              ? 'rgba(21, 25, 37, 0.96)'
              : '#FFFFFF',
            borderColor: isDark
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(20, 27, 45, 0.08)',
          },
          Platform.OS === 'web'
            ? ({
                className: isDark
                  ? 'sticky-stats-glass-dark'
                  : 'sticky-stats-glass-light',
              } as any)
            : null,
          stickyShadowStyle,
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onPressStatsCards}
          style={styles.statCell}
        >
          <Text style={[styles.statNum, { color: colors.textPrimary }]}>
            {collectedCount}
          </Text>
          <Text style={[styles.statCap, { color: colors.textSecondary }]}>
            藏了几张
          </Text>
        </TouchableOpacity>

        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onPressHero}
          style={styles.statCell}
        >
          <Text style={[styles.statNum, { color: colors.textPrimary }]}>
            {streakDays}
          </Text>
          <Text style={[styles.statCap, { color: colors.textSecondary }]}>
            连着几天
          </Text>
        </TouchableOpacity>

        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onPressHero}
          style={styles.statCell}
        >
          <Text style={[styles.statNum, { color: colors.gold }]}>
            {`${tasksDone}/${tasksTotal}`}
          </Text>
          <Text style={[styles.statCap, { color: colors.textSecondary }]}>
            今日小事
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            MicroSound.tick();
            onPressQuickDraw();
          }}
          style={[
            styles.ctaCircleBtn,
            { backgroundColor: isDark ? colors.holoBlue : '#141B2D' },
          ]}
          accessibilityLabel="撕开今日卡包"
        >
          <ArrowRightGlyph
            size={18}
            color={isDark ? '#08090D' : '#FFFFFF'}
          />
        </TouchableOpacity>
      </Animated.View>

      {Platform.OS === 'web' && (
        <style>{`
          .sticky-stats-glass-dark {
            backdrop-filter: blur(22px) saturate(180%);
            -webkit-backdrop-filter: blur(22px) saturate(180%);
          }
          .sticky-stats-glass-light {
            backdrop-filter: blur(20px) saturate(150%);
            -webkit-backdrop-filter: blur(20px) saturate(150%);
          }
        `}</style>
      )}
    </View>
  );
};

/**
 * 源自参考视频 01 + 04：紧接在吸顶数字卡下方的「7 天贴纸圆钮足迹条 + 当日生活手账卡片」
 * - 有记录日期显示粉彩圆底 + 白边贴纸；空白日期显示虚线圈 + 加号，点击立刻补记填色并弹不压暗面板
 */
interface SevenDayStickerStripProps {
  entries: Record<string, DailyJournalEntry>;
  selectedIsoDate: string;
  onSelectDate: (iso: string, wasEmpty: boolean) => void;
  onOpenEditor: (iso: string, autoFocus?: boolean) => void;
}

const MiniStripCell: React.FC<{
  isoDate: string;
  dayNum: number;
  isToday: boolean;
  isFuture: boolean;
  entry?: DailyJournalEntry;
  selected: boolean;
  isDark: boolean;
  borderColor: string;
  textPrimary: string;
  textSecondary: string;
  accentColor: string;
  onPress: () => void;
}> = ({
  dayNum,
  isToday,
  isFuture,
  entry,
  selected,
  isDark,
  borderColor,
  textPrimary,
  textSecondary,
  accentColor,
  onPress,
}) => {
  const popScale = useSharedValue(entry ? 1 : 0.96);

  useEffect(() => {
    if (entry?.justFilled) {
      popScale.value = 0.25;
      popScale.value = withSpring(1, { damping: 11, stiffness: 210 });
    } else if (entry) {
      popScale.value = withSpring(1, { damping: 14, stiffness: 220 });
    }
  }, [entry?.updatedAt, entry?.justFilled]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: popScale.value }],
  }));

  const stickerMeta = entry ? getLifeStickerMeta(entry.stickerId) : null;

  return (
    <TouchableOpacity
      activeOpacity={isFuture ? 1 : 0.8}
      disabled={isFuture}
      onPress={onPress}
      style={styles.stripDayCol}
    >
      <Animated.View
        style={[
          styles.stripOrb,
          entry && stickerMeta
            ? {
                backgroundColor: isDark
                  ? stickerMeta.orbColorDark
                  : stickerMeta.orbColorLight,
                borderColor: selected
                  ? isDark
                    ? accentColor
                    : '#141B2D'
                  : 'transparent',
                borderWidth: selected ? 2 : 1,
              }
            : isFuture
            ? {
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.03)'
                  : 'rgba(20,27,45,0.035)',
                borderColor: 'transparent',
                borderWidth: 1,
              }
            : {
                backgroundColor: isDark
                  ? 'rgba(255,255,255,0.03)'
                  : 'rgba(255,255,255,0.72)',
                borderColor: selected ? accentColor : borderColor,
                borderWidth: 1.3,
                borderStyle: 'dashed',
              },
          orbStyle,
        ]}
      >
        {entry ? (
          <LifeStickerSvg stickerId={entry.stickerId} size={30} />
        ) : !isFuture ? (
          <PlusGlyph
            size={14}
            color={isToday ? accentColor : textSecondary}
          />
        ) : null}
      </Animated.View>

      {isToday ? (
        <View
          style={[
            styles.todayPillBadge,
            { backgroundColor: isDark ? accentColor : '#141B2D' },
          ]}
        >
          <Text
            style={[
              styles.todayPillText,
              { color: isDark ? '#08090D' : '#FFFFFF' },
            ]}
          >
            今天
          </Text>
        </View>
      ) : (
        <Text
          style={[
            styles.stripDayNum,
            {
              color: selected ? textPrimary : textSecondary,
              fontWeight: selected ? '800' : '600',
              opacity: isFuture ? 0.35 : 1,
            },
          ]}
        >
          {dayNum}
        </Text>
      )}
    </TouchableOpacity>
  );
};

export const SevenDayJournalStrip: React.FC<SevenDayStickerStripProps> = ({
  entries,
  selectedIsoDate,
  onSelectDate,
  onOpenEditor,
}) => {
  const { colors, isDark } = useTheme();
  const today = new Date();
  const todayIso = getTodayIsoDate(today);

  // 呈现「过去 4 天 + 今天 + 未来 2 天」共 7 格，高度还原视频 00:00 的视觉节奏
  const days = Array.from({ length: 7 }, (_, idx) => {
    const offset = idx - 4; // -4,-3,-2,-1,0,+1,+2
    const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const iso = formatIsoDate(dt);
    return {
      isoDate: iso,
      dayNum: dt.getDate(),
      isToday: iso === todayIso,
      isFuture: offset > 0,
      entry: entries[iso],
    };
  });

  const activeEntry = entries[selectedIsoDate];
  const activeDateInfo = formatChineseDateLabel(selectedIsoDate);
  const moodMeta = mapScoreToMoodMeta(activeEntry?.moodScore ?? 54);
  const weatherKey: WeatherType = activeEntry?.weather || 'cloudy';
  const weatherMeta = WEATHER_DISPLAY[weatherKey] || WEATHER_DISPLAY.cloudy;
  const companion = getIpCompanion(activeEntry?.companionId || 'lanmei');

  return (
    <View style={styles.stripSection}>
      {/* 7 天圆形贴纸条 */}
      <View style={styles.stripRow}>
        {days.map((d) => (
          <MiniStripCell
            key={d.isoDate}
            isoDate={d.isoDate}
            dayNum={d.dayNum}
            isToday={d.isToday}
            isFuture={d.isFuture}
            entry={d.entry}
            selected={selectedIsoDate === d.isoDate}
            isDark={isDark}
            borderColor={colors.border}
            textPrimary={colors.textPrimary}
            textSecondary={colors.textSecondary}
            accentColor={isDark ? colors.holoBlue : '#141B2D'}
            onPress={() => {
              MicroSound.tick();
              onSelectDate(d.isoDate, !d.entry);
            }}
          />
        ))}
      </View>

      {/* 当日生活手账摘要卡（大日期数字 + 心情/天气 SVG 徽章 + 随记正文 + 调频按钮） */}
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => {
          MicroSound.tick();
          onOpenEditor(selectedIsoDate, false);
        }}
        style={[
          styles.dayJournalCard,
          {
            backgroundColor: isDark
              ? 'rgba(17, 19, 27, 0.88)'
              : 'rgba(255, 255, 255, 0.94)',
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.dayCardHeader}>
          <View style={styles.bigDateBlock}>
            <Text style={[styles.bigDayNum, { color: colors.textPrimary }]}>
              {activeDateInfo.dayNum}
            </Text>
            <View>
              <Text style={[styles.bigDaySub, { color: colors.textSecondary }]}>
                {`${activeDateInfo.monthDay} · ${activeDateInfo.weekdayCn}`}
              </Text>
              <View style={styles.tagPillsRow}>
                <View
                  style={[
                    styles.miniTagPill,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(20,27,45,0.06)',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.miniMoodDot,
                      { backgroundColor: moodMeta.color },
                    ]}
                  />
                  <Text style={[styles.miniTagText, { color: colors.textPrimary }]}>
                    {moodMeta.label}
                  </Text>
                </View>

                <View
                  style={[
                    styles.miniTagPill,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(20,27,45,0.06)',
                    },
                  ]}
                >
                  <WeatherGlyph
                    weather={weatherKey}
                    size={12}
                    color={isDark ? colors.holoBlue : '#2563EB'}
                  />
                  <Text style={[styles.miniTagText, { color: colors.textPrimary }]}>
                    {weatherMeta.cn}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.dayCardStickerRight}>
            <IpMascotSticker companionId={companion.id} size={52} />
          </View>
        </View>

        <Text
          style={[
            styles.journalBodyText,
            { color: activeEntry?.note ? colors.textPrimary : colors.textSecondary },
          ]}
          numberOfLines={3}
        >
          {activeEntry?.note ||
            '这一天还没有写下生活切片，轻触展开不压暗手账面板，选心情与天气同步点亮上方大标题。'}
        </Text>

        <View style={styles.dayCardFooter}>
          <View style={styles.footerHintRow}>
            <SparkleGlyph size={12} color={colors.gold} />
            <Text style={[styles.footerHintText, { color: colors.textSecondary }]}>
              {`${companion.name}守护中 · 点此不压暗调频`}
            </Text>
          </View>
          <View
            style={[
              styles.editPillBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(124, 232, 255, 0.14)'
                  : '#2563EB',
              },
            ]}
          >
            <PenEditGlyph
              size={11}
              color={isDark ? colors.holoBlue : '#FFFFFF'}
            />
            <Text
              style={[
                styles.editPillText,
                { color: isDark ? colors.holoBlue : '#FFFFFF' },
              ]}
            >
              接着写
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  pinnedWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 35,
  },
  staticWrapper: {
    marginBottom: 12,
  },
  heroBanner: {
    width: '100%',
    paddingHorizontal: 18,
    overflow: 'hidden',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  heroBannerRounded: {
    borderRadius: 28,
  },
  blobRight: {
    position: 'absolute',
    right: -32,
    top: 16,
    width: 196,
    height: 196,
    borderRadius: 98,
  },
  blobBottomLeft: {
    position: 'absolute',
    left: -40,
    bottom: -36,
    width: 170,
    height: 110,
    borderRadius: 55,
  },
  topControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    zIndex: 4,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 3,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  companionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 5,
    paddingRight: 11,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
  },
  companionPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
  },
  themeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  themeMiniText: {
    fontSize: 11,
    fontWeight: '800',
  },
  menuCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F43F5E',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  heroBodyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: 2,
    zIndex: 3,
  },
  headlineCol: {
    flex: 1,
    paddingRight: 4,
  },
  scriptEyebrow: {
    fontSize: 12.5,
    fontStyle: 'italic',
    fontWeight: '700',
    marginBottom: 2,
    letterSpacing: 0.3,
  },
  headlineLineClip: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  headlineLineText: {
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  heroSubtitle: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 6,
    fontWeight: '600',
    maxWidth: 205,
  },
  mascotStage: {
    width: 142,
    height: 164,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  floatingMiniSticker: {
    position: 'absolute',
    top: -4,
    right: 6,
    zIndex: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },
  mascotHolder: {
    marginBottom: 14,
  },
  overlapStatsCard: {
    marginTop: -STATS_OVERLAP_OFFSET,
    marginHorizontal: 18,
    height: STATS_CARD_HEIGHT,
    borderRadius: 20,
    borderWidth: 1,
    paddingLeft: 10,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 8,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statNum: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  statCap: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 24,
    opacity: 0.45,
  },
  ctaCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  // 7 天贴纸条 + 日记卡片
  stripSection: {
    marginHorizontal: 18,
    marginBottom: 16,
  },
  stripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 4,
  },
  stripDayCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  stripOrb: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripDayNum: {
    fontSize: 11,
  },
  todayPillBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  todayPillText: {
    fontSize: 10,
    fontWeight: '900',
  },
  dayJournalCard: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  dayCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  bigDateBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  bigDayNum: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  bigDaySub: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  tagPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  miniMoodDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  miniTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dayCardStickerRight: {
    marginLeft: 8,
  },
  journalBodyText: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 12,
  },
  dayCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(140, 149, 168, 0.22)',
  },
  footerHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  footerHintText: {
    fontSize: 11,
    fontWeight: '600',
  },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  editPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
});
