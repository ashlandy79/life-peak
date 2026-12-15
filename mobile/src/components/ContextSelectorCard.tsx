import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeContext';
import {
  ContextDrawEngine,
  WEEKDAY_KEYS,
  getTodayWeekdayKey,
  mapScoreToMoodMeta,
  MOBILITY_LABELS,
  type UserDrawContext,
} from '../services/ContextDrawEngine';
import type { WeatherType } from '../types/card';
import { MiniMoodFace } from './mood/MinimalMoodFace';
import { TactilePress } from './motion/MotionPrimitives';
import { MicroSound } from '../services/MicroSoundService';

interface ContextSelectorCardProps {
  onOpenRitual?: () => void;
  onOpenMoodDial?: () => void;
  onQuickDraw?: () => void;
  collectedCount?: number;
  tasksDone?: number;
  tasksTotal?: number;
  puzzleCollected?: number;
  puzzleTotal?: number;
}

const WEATHER_OPTIONS: { key: WeatherType; label: string; en: string; icon: string }[] = [
  { key: 'sunny', label: '晴光', en: 'SUNNY', icon: '☀️' },
  { key: 'cloudy', label: '多云', en: 'CLOUDY', icon: '☁️' },
  { key: 'rainy', label: '落雨', en: 'RAINY', icon: '🌧️' },
  { key: 'snowy', label: '清雪', en: 'SNOWY', icon: '❄️' },
];

const WEEKDAY_EN = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

/**
 * 单行翻滚大标题（源自参考视频 02 · Linked Headline）：
 * 仅当绑定选项变化时，这一行向下滚出、新字从上方平滑滚入，其余行与配图稳如泰山
 */
const LinkedHeadlineLine: React.FC<{
  text: string;
  color: string;
  accent?: boolean;
}> = ({ text, color, accent = false }) => {
  const [displayed, setDisplayed] = useState(text);
  const prevRef = useRef(text);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (prevRef.current === text) return;
    prevRef.current = text;
    // 先向下淡出，再从上方向下滑入新词
    translateY.value = withSequence(
      withTiming(14, { duration: 150, easing: Easing.out(Easing.quad) }),
      withTiming(-16, { duration: 0 }),
      withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) })
    );
    opacity.value = withSequence(
      withTiming(0, { duration: 140 }),
      withTiming(1, { duration: 300 })
    );
    const swapTimer = setTimeout(() => {
      setDisplayed(text);
    }, 145);
    return () => clearTimeout(swapTimer);
  }, [text]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <View style={styles.headlineLineClip}>
      <Animated.Text
        style={[
          styles.headlineLineText,
          accent && styles.headlineLineAccent,
          { color },
          animStyle,
        ]}
        numberOfLines={1}
      >
        {displayed}
      </Animated.Text>
    </View>
  );
};

/**
 * 融合参考视频 01 (数字卡压住头图) + 02 (三行联动大标题) 的手账情绪头图模块：
 * - 上半区：三行杂志感大标题（心情 / 天气 / 星期），点击下方天气胶囊或调节心情拨盘仅滚动对应一行
 * - 中段：Mon–Sun 软胶猫心情足迹条
 * - 下半区：用负上边距压住头图下沿的三格数字统计卡（已藏 / 今日小事 / 拼图）+ 右侧圆形快捷拆包按钮
 */
export const ContextSelectorCard: React.FC<ContextSelectorCardProps> = ({
  onOpenRitual,
  onOpenMoodDial,
  onQuickDraw,
  collectedCount = 0,
  tasksDone = 0,
  tasksTotal = 4,
  puzzleCollected = 0,
  puzzleTotal = 5,
}) => {
  const { colors, isDark } = useTheme();
  const [ctx, setCtx] = useState<UserDrawContext | null>(null);

  useEffect(() => {
    let active = true;
    ContextDrawEngine.getContext().then((loaded) => {
      if (active) setCtx(loaded);
    });
    const unsub = ContextDrawEngine.subscribe((next) => {
      if (active) setCtx(next);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  if (!ctx) return null;

  const todayKey = getTodayWeekdayKey();
  const currentScore = typeof ctx.pressureLevel === 'number' ? ctx.pressureLevel : 50;
  const moodMeta = mapScoreToMoodMeta(currentScore);
  const currentWeather =
    WEATHER_OPTIONS.find((w) => w.key === ctx.weather) || WEATHER_OPTIONS[0];
  const todayWeekdayEn = WEEKDAY_EN[new Date().getDay()];

  const history = {
    ...(ctx.weeklyMoodHistory || {}),
    [todayKey]: ctx.weeklyMoodHistory?.[todayKey] ?? currentScore,
  };

  const handleSelectWeather = (w: WeatherType) => {
    MicroSound.tick();
    void ContextDrawEngine.updateContext({ weather: w });
  };

  return (
    <View style={styles.outerWrap}>
      {/* 上半主头图卡（情绪三行大标题 + 天气快切 + 7天心情足迹） */}
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: isDark
              ? 'rgba(17, 19, 27, 0.90)'
              : 'rgba(255, 255, 255, 0.95)',
            borderColor: colors.border,
          },
        ]}
      >
        {/* 顶栏：身份铭牌 + 拨盘唤起按钮 */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={onOpenRitual}
            activeOpacity={0.75}
            style={styles.identityBtn}
          >
            <View style={[styles.signalDot, { backgroundColor: moodMeta.color }]} />
            <Text style={[styles.identityText, { color: colors.textPrimary }]}>
              {`${ctx.zodiacSign || '星盘'} · ${ctx.mbti || 'INFP'}`}
            </Text>
            <Text style={[styles.metaDivider, { color: colors.textSecondary }]}>//</Text>
            <Text style={[styles.metaBrief, { color: colors.textSecondary }]}>
              {MOBILITY_LABELS[ctx.mobility || 'nearby']}
            </Text>
          </TouchableOpacity>

          <TactilePress
            onPress={onOpenMoodDial}
            style={[
              styles.dialTriggerPill,
              {
                borderColor: moodMeta.color,
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.06)'
                  : 'rgba(13, 16, 23, 0.04)',
              },
            ]}
          >
            <Text style={[styles.dialTriggerText, { color: moodMeta.color }]}>
              {`✦ 调频 · ${moodMeta.label}`}
            </Text>
          </TactilePress>
        </View>

        {/* 三行联动大标题 + 内联天气快切胶囊 */}
        <View style={styles.headlineSection}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onOpenMoodDial}
            style={styles.headlineLeft}
          >
            <Text style={[styles.eyebrowScript, { color: colors.textSecondary }]}>
              Dear life pack,
            </Text>
            <LinkedHeadlineLine
              text={moodMeta.label}
              color={moodMeta.color}
              accent
            />
            <LinkedHeadlineLine
              text={`${currentWeather.en} · ${currentWeather.label}`}
              color={colors.textPrimary}
            />
            <LinkedHeadlineLine
              text={todayWeekdayEn}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {/* 右侧竖排极简天气切换胶囊：点一下上方第二行大标题即刻滚动切换 */}
          <View style={styles.weatherQuickCol}>
            {WEATHER_OPTIONS.map((w) => {
              const active = currentWeather.key === w.key;
              return (
                <TouchableOpacity
                  key={w.key}
                  activeOpacity={0.8}
                  onPress={() => handleSelectWeather(w.key)}
                  style={[
                    styles.weatherPill,
                    {
                      backgroundColor: active
                        ? isDark
                          ? 'rgba(124, 232, 255, 0.16)'
                          : 'rgba(13, 16, 23, 0.09)'
                        : isDark
                        ? 'rgba(255, 255, 255, 0.04)'
                        : 'rgba(13, 16, 23, 0.03)',
                      borderColor: active
                        ? isDark
                          ? colors.holoBlue
                          : colors.brand
                        : 'transparent',
                    },
                  ]}
                >
                  <Text style={styles.weatherIcon}>{w.icon}</Text>
                  <Text
                    style={[
                      styles.weatherLabel,
                      {
                        color: active ? colors.textPrimary : colors.textSecondary,
                        fontWeight: active ? '800' : '600',
                      },
                    ]}
                  >
                    {w.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 周一至周日软胶小猫心情足迹条 */}
        <TouchableOpacity
          onPress={onOpenMoodDial}
          activeOpacity={0.85}
          style={styles.weekRow}
        >
          {WEEKDAY_KEYS.map((day) => {
            const isToday = day === todayKey;
            const dayScore = history[day];
            return (
              <View
                key={day}
                style={[
                  styles.dayCol,
                  isToday && {
                    backgroundColor: isDark
                      ? 'rgba(124, 232, 255, 0.10)'
                      : 'rgba(14, 165, 233, 0.09)',
                    borderColor: isDark
                      ? 'rgba(124, 232, 255, 0.38)'
                      : 'rgba(14, 165, 233, 0.35)',
                  },
                ]}
              >
                <MiniMoodFace score={dayScore} size={26} isToday={isToday} />
                <Text
                  style={[
                    styles.dayLabel,
                    { color: isToday ? colors.textPrimary : colors.textSecondary },
                    isToday && styles.dayLabelToday,
                  ]}
                >
                  {day}
                </Text>
              </View>
            );
          })}
        </TouchableOpacity>
      </View>

      {/* 源自参考视频 01 · 数字卡压住头图下沿（Overlap Stats） */}
      <View
        style={[
          styles.overlapStatsCard,
          {
            backgroundColor: isDark
              ? 'rgba(22, 26, 38, 0.96)'
              : '#FFFFFF',
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.statCell}>
          <Text style={[styles.statNum, { color: colors.textPrimary }]}>
            {collectedCount}
          </Text>
          <Text style={[styles.statCap, { color: colors.textSecondary }]}>
            已藏卡片
          </Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statCell}>
          <Text style={[styles.statNum, { color: colors.textPrimary }]}>
            {tasksDone}/{tasksTotal}
          </Text>
          <Text style={[styles.statCap, { color: colors.textSecondary }]}>
            今日小事
          </Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
        <View style={styles.statCell}>
          <Text style={[styles.statNum, { color: colors.gold }]}>
            {puzzleCollected}/{puzzleTotal}
          </Text>
          <Text style={[styles.statCap, { color: colors.textSecondary }]}>
            拼图碎片
          </Text>
        </View>

        {onQuickDraw && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              MicroSound.tick();
              onQuickDraw();
            }}
            style={[
              styles.overlapArrowBtn,
              { backgroundColor: isDark ? colors.holoBlue : '#0D1017' },
            ]}
          >
            <Text
              style={[
                styles.overlapArrowText,
                { color: isDark ? '#08090D' : '#FFFFFF' },
              ]}
            >
              →
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    marginHorizontal: 20,
    marginBottom: 14,
  },
  heroCard: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    borderRadius: 24,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  identityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 5,
  },
  signalDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  identityText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  metaDivider: {
    fontSize: 10,
    opacity: 0.5,
  },
  metaBrief: {
    fontSize: 11,
    fontWeight: '500',
  },
  dialTriggerPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  dialTriggerText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  headlineSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  headlineLeft: {
    flex: 1,
  },
  eyebrowScript: {
    fontSize: 11,
    fontStyle: 'italic',
    fontWeight: '600',
    marginBottom: 2,
    opacity: 0.85,
  },
  headlineLineClip: {
    overflow: 'hidden',
    minHeight: 28,
    justifyContent: 'center',
  },
  headlineLineText: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: 0.6,
    lineHeight: 26,
  },
  headlineLineAccent: {
    fontSize: 23,
    lineHeight: 28,
  },
  weatherQuickCol: {
    gap: 5,
    alignItems: 'flex-end',
  },
  weatherPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  weatherIcon: {
    fontSize: 11,
  },
  weatherLabel: {
    fontSize: 10.5,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 3,
  },
  dayLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  dayLabelToday: {
    fontWeight: '900',
  },
  overlapStatsCard: {
    marginTop: -14,
    marginHorizontal: 10,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 6,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statNum: {
    fontSize: 17,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  statCap: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 24,
    opacity: 0.55,
  },
  overlapArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  overlapArrowText: {
    fontSize: 17,
    fontWeight: '900',
  },
});
