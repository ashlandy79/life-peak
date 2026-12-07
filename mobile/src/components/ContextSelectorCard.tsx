import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import {
  ContextDrawEngine,
  WEEKDAY_KEYS,
  getTodayWeekdayKey,
  mapScoreToMoodMeta,
  MOBILITY_LABELS,
  type UserDrawContext,
} from '../services/ContextDrawEngine';
import { MiniMoodFace } from './mood/MinimalMoodFace';
import { TactilePress } from './motion/MotionPrimitives';

interface ContextSelectorCardProps {
  onOpenRitual?: () => void;
  onOpenMoodDial?: () => void;
}

const WEATHER_SHORT: Record<string, string> = {
  sunny: '晴光',
  rainy: '落雨',
  cloudy: '多云',
  snowy: '清雪',
  windy: '微风',
  any: '全天',
};

/**
 * 路线 A 全动效「本周心情足迹 & 频率调谐坞」：
 * - 彻底取消传统下拉表单和按钮墙
 * - 复刻参考图左屏「Mon–Sun 软胶猫心情足迹条」
 * - 轻触任意位置即唤起全屏弧形刻度心情拨盘，轻触身份铭牌可重测星盘/MBTI
 */
export const ContextSelectorCard: React.FC<ContextSelectorCardProps> = ({
  onOpenRitual,
  onOpenMoodDial,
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
  const history = {
    ...(ctx.weeklyMoodHistory || {}),
    [todayKey]: ctx.weeklyMoodHistory?.[todayKey] ?? currentScore,
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark
            ? 'rgba(17, 19, 27, 0.88)'
            : 'rgba(255, 255, 255, 0.94)',
          borderColor: colors.border,
          marginHorizontal: 20,
        },
      ]}
    >
      {/* 顶栏：身份铭牌 + 实时状态与拨盘唤起按钮 */}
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
            {`${MOBILITY_LABELS[ctx.mobility || 'nearby']} · ${WEATHER_SHORT[ctx.weather] || '晴光'}`}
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
            {`✦ ${moodMeta.label}`}
          </Text>
        </TactilePress>
      </View>

      {/* 周一至周日软胶小猫心情足迹条（点按直接进入弧形拨盘） */}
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
              <MiniMoodFace score={dayScore} size={28} isToday={isToday} />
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
  );
};

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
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
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  dayCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 4,
  },
  dayLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  dayLabelToday: {
    fontWeight: '900',
  },
});
