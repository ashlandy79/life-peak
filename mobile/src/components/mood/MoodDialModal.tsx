import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Path, Line } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  withSpring,
  withRepeat,
  withSequence,
  withTiming,
  interpolateColor,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import {
  ContextDrawEngine,
  mapScoreToMoodMeta,
  getTodayWeekdayKey,
  getTodayIsoDate,
  WEEKDAY_KEYS,
  MOOD_CANVAS_STOPS,
  MOOD_CANVAS_COLORS,
  MOBILITY_LABELS,
  type UserDrawContext,
} from '../../services/ContextDrawEngine';
import type { MobilityType, WeatherType } from '../../types/card';
import { MinimalMoodFace, MiniMoodFace } from './MinimalMoodFace';
import { ArcMoodDial } from './ArcMoodDial';
import { TactilePress } from '../motion/MotionPrimitives';
import { MicroSound } from '../../services/MicroSoundService';

interface MoodDialModalProps {
  visible: boolean;
  ctaLabel?: string;
  onClose: () => void;
  onConfirmed?: (ctx: UserDrawContext) => void;
}

const MOBILITY_ORDER: MobilityType[] = ['still', 'nearby', 'explore'];
const WEATHER_ORDER: { value: WeatherType; label: string }[] = [
  { value: 'sunny', label: '晴光' },
  { value: 'rainy', label: '落雨' },
  { value: 'cloudy', label: '多云' },
  { value: 'windy', label: '微风' },
];
const DAY_SHORT: Record<string, string> = {
  Mon: 'M',
  Tue: 'T',
  Wed: 'W',
  Thu: 'T',
  Fri: 'F',
  Sat: 'S',
  Sun: 'S',
};

const BLOB_LIGHT_COLORS = [
  '#F29A94',
  '#9EB6D0',
  '#AED0BC',
  '#C0B7E4',
  '#FDE096',
] as const;

const BLOB_WARM_COLORS = [
  '#B8524D',
  '#58708A',
  '#628E76',
  '#766AA4',
  '#D99E38',
] as const;

const AnimatedWeatherGlyph: React.FC<{ weather: WeatherType; color: string }> = ({
  weather,
  color,
}) => {
  if (weather === 'sunny') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="4.5" fill={color} />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <Line
            key={deg}
            x1="12"
            y1="2.5"
            x2="12"
            y2="5.2"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            transform={`rotate(${deg} 12 12)`}
          />
        ))}
      </Svg>
    );
  }
  if (weather === 'rainy') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Path
          d="M7 14 H17.5 A3.5 3.5 0 0 0 18 7.2 A5 5 0 0 0 8.2 6.5 A3.8 3.8 0 0 0 7 14 Z"
          fill={color}
        />
        <Line x1="9" y1="16.5" x2="7.5" y2="20" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        <Line x1="14" y1="16.5" x2="12.5" y2="20" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      </Svg>
    );
  }
  if (weather === 'windy') {
    return (
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Path d="M3 9 H15 A2.5 2.5 0 1 0 13 5" stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <Path d="M3 14 H19 A2.5 2.5 0 1 1 17 18" stroke={color} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path
        d="M6.5 16 H17.5 A3.5 3.5 0 0 0 18 9.2 A5 5 0 0 0 8.2 8.5 A3.8 3.8 0 0 0 6.5 16 Z"
        fill={color}
      />
    </Svg>
  );
};

/**
 * 图 1 同款全画幅低饱和色卡 + iOS State of Mind 液体丝滑渐变 + 极简满屏电子脸目光追踪 + 弧形刻度拨盘 + 底部本周打卡白卡
 */
export const MoodDialModal: React.FC<MoodDialModalProps> = ({
  visible,
  ctaLabel = '✦ 记录今日心情频率',
  onClose,
  onConfirmed,
}) => {
  const { width: winWidth } = useWindowDimensions();
  const isDesktop = winWidth >= 768;
  const contentWidth = Math.min(winWidth, 460);
  const blobUpperSize = Math.min(Math.max(winWidth * 0.85, 340), 760);
  const blobLowerSize = Math.min(Math.max(winWidth * 0.78, 300), 680);

  const [score, setScore] = useState(50);
  const [mobility, setMobility] = useState<MobilityType>('nearby');
  const [weather, setWeather] = useState<WeatherType>('sunny');
  const [weeklyHistory, setWeeklyHistory] = useState<Record<string, number>>({});
  const faceCenterRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rootBoxRef = React.useRef<{ left: number; top: number; width: number; height: number }>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });

  // 核心连续共享值：在手势帧直接插值背景色彩与极简情绪脸目光
  const scoreSV = useSharedValue(50);
  const blobDriftSV = useSharedValue(0);
  const gazeX = useSharedValue(0);
  const gazeY = useSharedValue(0);
  const pointerActiveSV = useSharedValue(0);
  // 切换情绪档位时的柔和径向水彩晕染波纹
  const washScaleSV = useSharedValue(0.45);
  const washOpacitySV = useSharedValue(0);
  const prevMoodRef = React.useRef<string>('');

  useAnimatedReaction(
    () => scoreSV.value,
    (v) => {
      if (!pointerActiveSV.value) {
        gazeX.value = ((v - 50) / 50) * 0.6;
      }
    }
  );

  useEffect(() => {
    blobDriftSV.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, []);

  useEffect(() => {
    if (!visible) return;
    ContextDrawEngine.getContext().then((ctx) => {
      const nextScore = typeof ctx.pressureLevel === 'number' ? ctx.pressureLevel : 50;
      setScore(nextScore);
      scoreSV.value = withSpring(nextScore, { damping: 18, stiffness: 160 });
      setMobility(ctx.mobility || 'nearby');
      setWeather(ctx.weather || 'sunny');
      setWeeklyHistory(ctx.weeklyMoodHistory || {});
    });
  }, [visible]);

  const moodMeta = mapScoreToMoodMeta(score);
  const todayKey = getTodayWeekdayKey();

  // 情绪跨越档位边界时触发一圈柔和径向光晕晕染过渡
  useEffect(() => {
    if (!visible) return;
    if (prevMoodRef.current && prevMoodRef.current !== moodMeta.mood) {
      washScaleSV.value = 0.45;
      washOpacitySV.value = 0.34;
      washScaleSV.value = withTiming(1.85, {
        duration: 640,
        easing: Easing.out(Easing.cubic),
      });
      washOpacitySV.value = withTiming(0, {
        duration: 640,
        easing: Easing.out(Easing.quad),
      });
    }
    prevMoodRef.current = moodMeta.mood;
  }, [moodMeta.mood, visible]);

  const washRippleStyle = useAnimatedStyle(() => ({
    opacity: washOpacitySV.value,
    transform: [{ scale: washScaleSV.value }],
  }));

  // iOS 液体级全屏色彩平滑插值（UI 线程 60/120fps 执行）
  const fluidCanvasStyle = useAnimatedStyle(() => {
    const bg = interpolateColor(
      scoreSV.value,
      [...MOOD_CANVAS_STOPS],
      [...MOOD_CANVAS_COLORS]
    );
    return { backgroundColor: bg };
  });

  // 顶部呼吸液态柔光团（模拟 iOS State of Mind 光晕流动）
  const upperBlobStyle = useAnimatedStyle(() => {
    const bg = interpolateColor(
      scoreSV.value,
      [...MOOD_CANVAS_STOPS],
      [...BLOB_LIGHT_COLORS]
    );
    return {
      backgroundColor: bg,
      transform: [
        { translateX: (blobDriftSV.value - 0.5) * 34 },
        { translateY: (0.5 - blobDriftSV.value) * 22 },
        { scale: 0.94 + blobDriftSV.value * 0.14 },
      ],
    };
  });

  // 中下部深层液态色团
  const lowerBlobStyle = useAnimatedStyle(() => {
    const bg = interpolateColor(
      scoreSV.value,
      [...MOOD_CANVAS_STOPS],
      [...BLOB_WARM_COLORS]
    );
    return {
      backgroundColor: bg,
      transform: [
        { translateX: (0.5 - blobDriftSV.value) * 28 },
        { translateY: (blobDriftSV.value - 0.5) * 18 },
        { scale: 1.08 - blobDriftSV.value * 0.12 },
      ],
    };
  });

  const handleCycleMobility = () => {
    if (Platform.OS !== 'web') {
      try {
        void Haptics.selectionAsync();
      } catch {}
    }
    const idx = MOBILITY_ORDER.indexOf(mobility);
    setMobility(MOBILITY_ORDER[(idx + 1) % MOBILITY_ORDER.length]);
  };

  const handleCycleWeather = () => {
    if (Platform.OS !== 'web') {
      try {
        void Haptics.selectionAsync();
      } catch {}
    }
    const idx = WEATHER_ORDER.findIndex((w) => w.value === weather);
    setWeather(WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length].value);
  };

  const handleConfirm = async () => {
    MicroSound.success();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
    }
    const current = await ContextDrawEngine.getContext();
    const nextHistory = {
      ...(current.weeklyMoodHistory || {}),
      [todayKey]: score,
    };

    const updated = await ContextDrawEngine.updateContext({
      pressureLevel: score,
      mood: moodMeta.mood,
      mobility,
      location: mobility === 'still' ? 'home' : 'outdoor',
      weather,
      weeklyMoodHistory: nextHistory,
      lastMoodTunedDate: getTodayIsoDate(),
    });
    onConfirmed?.(updated);
    onClose();
  };

  const formatHeaderDate = () => {
    const d = new Date();
    const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return `${d.getMonth() + 1}月${d.getDate()}日 · ${weekNames[d.getDay()]}`;
  };

  const liveHistory = {
    ...weeklyHistory,
    [todayKey]: score,
  };
  const checkedDaysCount = WEEKDAY_KEYS.filter((k) => liveHistory[k] !== undefined).length;
  const currentWeatherLabel = WEATHER_ORDER.find((w) => w.value === weather)?.label || '晴光';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Animated.View
        style={[styles.screen, fluidCanvasStyle]}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          rootBoxRef.current = { left: 0, top: 0, width, height };
        }}
        {...(Platform.OS === 'web'
          ? ({
              onMouseMove: (e: any) => {
                pointerActiveSV.value = 1;
                const rect = e.currentTarget?.getBoundingClientRect?.();
                const cx = faceCenterRef.current.x || (rect ? rect.width / 2 : 0);
                const cy = faceCenterRef.current.y || (rect ? rect.height * 0.42 : 0);
                if (!rect || cx <= 0 || cy <= 0) return;
                const dx = e.clientX - rect.left - cx;
                const dy = e.clientY - rect.top - cy;
                const nx = Math.max(-1, Math.min(1, dx / Math.max(180, rect.width * 0.35)));
                const ny = Math.max(-1, Math.min(1, dy / Math.max(180, rect.height * 0.35)));
                gazeX.value = withSpring(nx, { damping: 14, stiffness: 120 });
                gazeY.value = withSpring(ny, { damping: 14, stiffness: 120 });
              },
              onMouseLeave: () => {
                pointerActiveSV.value = 0;
                gazeX.value = withSpring(0, { damping: 14, stiffness: 120 });
                gazeY.value = withSpring(0, { damping: 14, stiffness: 120 });
              },
            } as any)
          : {})}
      >
        {/* 液体双层呼吸光晕层（不阻挡手势） */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.fluidBlobUpper,
            {
              width: blobUpperSize,
              height: blobUpperSize,
              borderRadius: blobUpperSize / 2,
            },
            upperBlobStyle,
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.fluidBlobLower,
            {
              width: blobLowerSize,
              height: blobLowerSize,
              borderRadius: blobLowerSize / 2,
            },
            lowerBlobStyle,
          ]}
        />

        {/* 情绪切档水彩扩散过渡晕染层 */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.washRipple,
            {
              width: blobLowerSize * 0.72,
              height: blobLowerSize * 0.72,
              borderRadius: blobLowerSize * 0.36,
              backgroundColor: moodMeta.blobSecondary,
            },
            washRippleStyle,
          ]}
        />

        {/* 1. 顶部图 1 极简杂志风顶栏 */}
        <View style={[styles.topSection, isDesktop && { maxWidth: 460 }]}>
          <View style={styles.topNavRow}>
            <TouchableOpacity
              onPress={onClose}
              style={styles.iconCircleBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.navIconText}>‹</Text>
            </TouchableOpacity>

            <View style={styles.dateTitleBlock}>
              <Text style={styles.dateCaption}>{formatHeaderDate()}</Text>
              <Text style={styles.todayHeading}>Today</Text>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={styles.iconCircleBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.closeIconText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* 轻量胶囊微调：行动意愿 & 天气，悬浮半透白玻璃 */}
          <View style={styles.contextPillsRow}>
            <TactilePress onPress={handleCycleMobility} style={styles.glassContextPill}>
              <Text style={styles.glassContextText}>
                {`◎ ${MOBILITY_LABELS[mobility]}`}
              </Text>
            </TactilePress>

            <TactilePress onPress={handleCycleWeather} style={styles.glassContextPill}>
              <AnimatedWeatherGlyph weather={weather} color="#1F1B18" />
              <Text style={styles.glassContextText}>{currentWeatherLabel}</Text>
            </TactilePress>
          </View>
        </View>

        {/* 2. 中央全画幅极简电子萌脸（支持目光追踪） + 大字号情绪直觉标题 */}
        <View
          style={styles.centerHeroStage}
          onLayout={(e) => {
            const { x, y, width, height } = e.nativeEvent.layout;
            faceCenterRef.current = { x: x + width / 2, y: y + height * 0.42 };
          }}
        >
          <MinimalMoodFace
            score={score}
            scoreSV={scoreSV}
            gazeX={gazeX}
            gazeY={gazeY}
            size={220}
          />

          <View style={styles.moodHeadlineGroup}>
            <Text style={styles.moodEnHeadline}>{moodMeta.enLabel}</Text>
            <Text style={styles.moodZhSubtitle}>
              {`${moodMeta.label} · ${moodMeta.sub}`}
            </Text>
          </View>
        </View>

        {/* 3. 弧形刻度拨盘（带阻尼回落超调与虹彩刻线，同步驱动全屏液态色彩） */}
        <View style={styles.dialSection}>
          <ArcMoodDial
            value={score}
            onChange={setScore}
            accentColor="#1F1B18"
            externalValueSV={scoreSV}
            canvasMode={true}
            keyboardEnabled={visible}
          />
        </View>

        {/* 4. 底部图 1 同款纯白圆角「This Week 本周打卡面板」+ 确认按钮 */}
        <View style={[styles.weeklyCard, isDesktop && { maxWidth: 460 }]}>
          <View style={styles.weeklyHeaderRow}>
            <Text style={styles.weeklyTitle}>This Week · 本周足迹</Text>
            <Text style={styles.weeklyCountText}>
              {`已调频 ${checkedDaysCount} 天`}
            </Text>
          </View>

          <View style={styles.weekGridRow}>
            {WEEKDAY_KEYS.map((day) => {
              const isToday = day === todayKey;
              const dayVal = liveHistory[day];
              return (
                <View key={day} style={styles.weekDayCol}>
                  <Text
                    style={[
                      styles.weekDayLetter,
                      isToday && styles.weekDayLetterToday,
                    ]}
                  >
                    {DAY_SHORT[day]}
                  </Text>
                  <MiniMoodFace
                    score={dayVal}
                    size={Math.min(36, Math.floor((contentWidth - 96) / 7))}
                    isToday={isToday}
                  />
                </View>
              );
            })}
          </View>

          <TactilePress onPress={() => void handleConfirm()} style={styles.confirmBtn}>
            <Text style={styles.confirmBtnText}>{ctaLabel}</Text>
          </TactilePress>
        </View>
      </Animated.View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: Platform.OS === 'ios' ? 52 : 38,
    paddingBottom: Platform.OS === 'ios' ? 28 : 18,
    paddingHorizontal: 18,
    justifyContent: 'space-between',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  fluidBlobUpper: {
    position: 'absolute',
    top: -60,
    left: -40,
    opacity: 0.52,
  },
  fluidBlobLower: {
    position: 'absolute',
    bottom: 120,
    right: -60,
    opacity: 0.36,
  },
  washRipple: {
    position: 'absolute',
    top: '28%',
    alignSelf: 'center',
  },
  topSection: {
    width: '100%',
    alignItems: 'center',
    gap: 8,
    zIndex: 5,
  },
  topNavRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 253, 248, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1F1B18',
    marginTop: -2,
  },
  closeIconText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1F1B18',
  },
  dateTitleBlock: {
    alignItems: 'center',
  },
  dateCaption: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(31, 27, 24, 0.72)',
    letterSpacing: 0.5,
  },
  todayHeading: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1F1B18',
    letterSpacing: 0.4,
    marginTop: 1,
  },
  contextPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  glassContextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 253, 248, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(31, 27, 24, 0.12)',
  },
  glassContextText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1F1B18',
  },
  centerHeroStage: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    marginTop: -4,
  },
  moodHeadlineGroup: {
    alignItems: 'center',
    marginTop: 2,
  },
  moodEnHeadline: {
    fontSize: 34,
    fontWeight: '900',
    color: '#1F1B18',
    letterSpacing: 0.4,
  },
  moodZhSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(31, 27, 24, 0.76)',
    marginTop: 2,
  },
  dialSection: {
    width: '100%',
    alignItems: 'center',
    zIndex: 5,
    marginVertical: -6,
  },
  weeklyCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FCFAF5',
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 14,
    shadowColor: '#1F1B18',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 8,
    zIndex: 6,
  },
  weeklyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  weeklyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1F1B18',
  },
  weeklyCountText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#78716C',
  },
  weekGridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  weekDayCol: {
    alignItems: 'center',
    gap: 5,
  },
  weekDayLetter: {
    fontSize: 11,
    fontWeight: '700',
    color: '#78716C',
  },
  weekDayLetterToday: {
    color: '#1F1B18',
    fontWeight: '900',
  },
  confirmBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1F1B18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#FCFAF5',
    letterSpacing: 0.8,
  },
});
