import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import {
  CardDefinition,
  EVENT_MATERIAL_STYLES,
  SEASONAL_MATERIAL_STYLE,
  UserCardInstance,
} from '../types/card';

interface ActivityHeatmapCardProps {
  instances: UserCardInstance[];
  cardMap: Map<string, CardDefinition>;
  onSelectInstance?: (instanceId: string) => void;
}

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

function toLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

/**
 * LIFE PACK V2.1「真实生活足迹月历」：
 * - 严格移除「Fill the Gap 虚线 + 补记」与「连续打卡/断签焦虑」
 * - 仅点亮用户真实完成并收藏过卡片的日期，颜色源自当日卡片材质色温
 * - 轻触已点亮的日期，直接翻开当天收藏的卡片详情
 */
export const ActivityHeatmapCard: React.FC<ActivityHeatmapCardProps> = ({
  instances,
  cardMap,
  onSelectInstance,
}) => {
  const { colors, isDark } = useTheme();

  const { monthTitle, cells, activeDaysCount } = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayIso = toLocalIsoDate(now);

    const byDate = new Map<string, { instance: UserCardInstance; accent: string }>();
    for (const inst of instances) {
      if (inst.status !== 'COLLECTED') continue;
      const isoSource = inst.collectedAt || inst.completedAt || inst.obtainedAt;
      if (!isoSource) continue;
      const d = new Date(isoSource);
      if (Number.isNaN(d.getTime())) continue;
      const key = toLocalIsoDate(d);
      if (!byDate.has(key)) {
        const def = cardMap.get(inst.cardId);
        const accent = def
          ? def.editionType === 'seasonal'
            ? SEASONAL_MATERIAL_STYLE.accentHex
            : EVENT_MATERIAL_STYLES[def.eventCategory]?.accentHex || '#6495B4'
          : '#6495B4';
        byDate.set(key, { instance: inst, accent });
      }
    }

    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday-first offset (0 = Mon ... 6 = Sun)
    const leadingBlanks = (firstDay.getDay() + 6) % 7;

    const list: Array<{
      key: string;
      dayNum?: number;
      isToday?: boolean;
      record?: { instance: UserCardInstance; accent: string };
    }> = [];

    for (let i = 0; i < leadingBlanks; i++) {
      list.push({ key: `blank-${i}` });
    }

    let litCount = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(
        2,
        '0'
      )}`;
      const record = byDate.get(iso);
      if (record) litCount++;
      list.push({
        key: iso,
        dayNum: day,
        isToday: iso === todayIso,
        record,
      });
    }

    return {
      monthTitle: `${year}年 ${month + 1}月`,
      cells: list,
      activeDaysCount: litCount,
    };
  }, [instances, cardMap]);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>生活足迹</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {monthTitle} · 本月点亮 {activeDaysCount} 天（留白的日子也很好）
          </Text>
        </View>
      </View>

      <View style={styles.weekRow}>
        {WEEK_LABELS.map((w) => (
          <Text key={w} style={[styles.weekLabel, { color: colors.textMuted }]}>
            {w}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((cell) => {
          if (!cell.dayNum) {
            return <View key={cell.key} style={styles.cell} />;
          }
          const lit = Boolean(cell.record);
          return (
            <TouchableOpacity
              key={cell.key}
              style={styles.cell}
              disabled={!lit}
              activeOpacity={lit ? 0.72 : 1}
              onPress={() => {
                if (cell.record && onSelectInstance) {
                  onSelectInstance(cell.record.instance.instanceId);
                }
              }}
            >
              <View
                style={[
                  styles.dayOrb,
                  lit && cell.record
                    ? { backgroundColor: cell.record.accent }
                    : {
                        backgroundColor: isDark
                          ? 'rgba(255,255,255,0.04)'
                          : 'rgba(24,24,27,0.035)',
                      },
                  cell.isToday && !lit
                    ? { borderWidth: 1, borderColor: colors.textMuted }
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.dayNum,
                    {
                      color: lit
                        ? '#FFFFFF'
                        : cell.isToday
                        ? colors.textPrimary
                        : colors.textMuted,
                      fontWeight: lit || cell.isToday ? '700' : '500',
                    },
                  ]}
                >
                  {cell.dayNum}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekLabel: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
  },
  dayOrb: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNum: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
});
