import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { UserCardInstance } from '../types/card';
import { MicroSound } from '../services/MicroSoundService';
import {
  DailyJournalService,
  formatIsoDate,
  type DailyJournalEntry,
} from '../services/DailyJournalService';
import { getTodayIsoDate } from '../services/ContextDrawEngine';
import {
  LIFE_STICKERS,
  LifeStickerSvg,
  IpMascotSticker,
  getLifeStickerMeta,
  type LifeStickerId,
} from './LifeStickerArt';
import { PlusGlyph, SparkleGlyph } from './VideoStyleIcons';

interface CalendarDayCell {
  isoDate: string;
  dayNum: number;
  monthLabel?: string;
  isToday: boolean;
  isFuture: boolean;
  cardCount: number;
  entry?: DailyJournalEntry;
  stickerId?: LifeStickerId;
}

interface ActivityHeatmapCardProps {
  instances: UserCardInstance[];
  onPressFillGap?: () => void;
  /** 选中/补记某天时，通知父级打开不压暗手账面板（带自动聚焦输入框） */
  onOpenDateEditor?: (isoDate: string, autoFocus: boolean, entry?: DailyJournalEntry) => void;
}

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

const StickerDayOrb: React.FC<{
  cell: CalendarDayCell;
  index: number;
  selected: boolean;
  justFilled: boolean;
  isDark: boolean;
  accentColor: string;
  borderColor: string;
  textPrimary: string;
  textSecondary: string;
  onPress: () => void;
}> = ({
  cell,
  index,
  selected,
  justFilled,
  isDark,
  accentColor,
  borderColor,
  textPrimary,
  textSecondary,
  onPress,
}) => {
  const hasRecord = Boolean(cell.entry || cell.cardCount > 0);
  const entranceScale = useSharedValue(0.75);
  const entranceOpacity = useSharedValue(0);
  const fillBurstScale = useSharedValue(hasRecord ? 1 : 0);

  useEffect(() => {
    const row = Math.floor(index / 7);
    const col = index % 7;
    const rippleDelay = (row + col) * 24;
    entranceScale.value = withDelay(
      rippleDelay,
      withSpring(1, { damping: 15, stiffness: 200 })
    );
    entranceOpacity.value = withDelay(
      rippleDelay,
      withTiming(1, { duration: 220 })
    );
  }, [index]);

  // 参考视频 04 · 圆心填满颜色动效：点击空格创建记录瞬间，颜色圆从圆心 0 → 1.1 → 1 弹性绽放
  useEffect(() => {
    if (justFilled) {
      fillBurstScale.value = 0.05;
      fillBurstScale.value = withSequence(
        withSpring(1.12, { damping: 10, stiffness: 240 }),
        withSpring(1, { damping: 14, stiffness: 220 })
      );
    } else {
      fillBurstScale.value = hasRecord ? 1 : 0;
    }
  }, [hasRecord, justFilled]);

  const wrapAnim = useAnimatedStyle(() => ({
    opacity: entranceOpacity.value,
    transform: [{ scale: entranceScale.value * (selected ? 1.07 : 1) }],
  }));

  const radialFillStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fillBurstScale.value }],
    opacity: fillBurstScale.value > 0.02 ? 1 : 0,
  }));

  const stickerId: LifeStickerId =
    cell.entry?.stickerId ||
    cell.stickerId ||
    LIFE_STICKERS[index % LIFE_STICKERS.length].id;
  const stickerMeta = getLifeStickerMeta(stickerId);

  return (
    <Animated.View style={[styles.cellCol, wrapAnim]}>
      <TouchableOpacity
        activeOpacity={cell.isFuture ? 1 : 0.8}
        disabled={cell.isFuture}
        onPress={onPress}
        style={styles.cellTouch}
      >
        <View
          style={[
            styles.circleSlot,
            cell.isFuture
              ? {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.03)'
                    : 'rgba(20, 27, 45, 0.035)',
                  borderColor: 'transparent',
                  borderWidth: 1,
                }
              : hasRecord
              ? {
                  borderColor: cell.isToday
                    ? isDark
                      ? accentColor
                      : '#141B2D'
                    : selected
                    ? accentColor
                    : 'transparent',
                  borderWidth: cell.isToday || selected ? 2 : 1,
                }
              : {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.025)'
                    : 'rgba(20, 27, 45, 0.02)',
                  borderColor: cell.isToday ? accentColor : borderColor,
                  borderWidth: 1.3,
                  borderStyle: 'dashed',
                },
          ]}
        >
          {/* 从圆心填满的粉彩圆底 + 贴纸 */}
          {hasRecord && (
            <Animated.View
              style={[
                styles.radialFillOrb,
                {
                  backgroundColor: isDark
                    ? stickerMeta.orbColorDark
                    : stickerMeta.orbColorLight,
                },
                radialFillStyle,
              ]}
            >
              <LifeStickerSvg stickerId={stickerId} size={28} />
            </Animated.View>
          )}

          {/* 空日期居中加号 */}
          {!hasRecord && !cell.isFuture && (
            <PlusGlyph
              size={13}
              color={cell.isToday ? accentColor : textSecondary}
            />
          )}
        </View>

        {cell.isToday ? (
          <View
            style={[
              styles.todayBadge,
              { backgroundColor: isDark ? accentColor : '#141B2D' },
            ]}
          >
            <Text
              style={[
                styles.todayBadgeText,
                { color: isDark ? '#08090D' : '#FFFFFF' },
              ]}
            >
              今天
            </Text>
          </View>
        ) : (
          <Text
            style={[
              styles.dayCaption,
              {
                color: cell.monthLabel
                  ? accentColor
                  : selected
                  ? textPrimary
                  : textSecondary,
                opacity: cell.isFuture ? 0.35 : 1,
                fontWeight: cell.monthLabel || selected ? '800' : '600',
              },
            ]}
          >
            {cell.monthLabel || cell.dayNum}
          </Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

/**
 * 源自参考视频 04 · Fill the Gap（五周月历贴纸网格，空日期点击即刻圆心填色并补写）：
 * - 严格按周一至周日排布 5 周（35 天）手账贴纸圆阵
 * - 有收集记录或手账随记的日期显示柔和粉彩圆底 + LIFE PACK 模切小贴纸
 * - 过去留白日期显示虚线圈 + 加号，点击立刻创建记录并从圆心填满颜色，同时弹出不压暗面板聚焦输入框
 */
export const ActivityHeatmapCard: React.FC<ActivityHeatmapCardProps> = ({
  instances,
  onPressFillGap,
  onOpenDateEditor,
}) => {
  const { colors, isDark } = useTheme();
  const [entries, setEntries] = useState<Record<string, DailyJournalEntry>>({});
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [recentlyFilledIso, setRecentlyFilledIso] = useState<string | null>(null);

  const countBump = useSharedValue(1);

  useEffect(() => {
    let active = true;
    DailyJournalService.getEntries().then((loaded) => {
      if (active) setEntries(loaded);
    });
    const unsub = DailyJournalService.subscribe((next) => {
      if (active) setEntries(next);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const cells = useMemo<CalendarDayCell[]>(() => {
    const cardsByDate = new Map<string, number>();
    for (const inst of instances || []) {
      if (!inst?.obtainedAt) continue;
      const d = new Date(inst.obtainedAt);
      if (Number.isNaN(d.getTime())) continue;
      const iso = formatIsoDate(d);
      cardsByDate.set(iso, (cardsByDate.get(iso) || 0) + 1);
    }

    const today = new Date();
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayIso = getTodayIsoDate(today);

    // 计算本周周一，向前推 4 周，构成严格 5 周 × 7 列（35 天）月历网格
    const dow = todayMidnight.getDay(); // 0=Sun..6=Sat
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    const thisMonday = new Date(
      todayMidnight.getFullYear(),
      todayMidnight.getMonth(),
      todayMidnight.getDate() + mondayOffset
    );
    const gridStart = new Date(
      thisMonday.getFullYear(),
      thisMonday.getMonth(),
      thisMonday.getDate() - 28
    );

    const list: CalendarDayCell[] = [];
    for (let i = 0; i < 35; i++) {
      const dt = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      const iso = formatIsoDate(dt);
      const dayNum = dt.getDate();
      const cardCount = cardsByDate.get(iso) || 0;
      const entry = entries[iso];
      list.push({
        isoDate: iso,
        dayNum,
        monthLabel: dayNum === 1 ? `${dt.getMonth() + 1}月` : undefined,
        isToday: iso === todayIso,
        isFuture: dt.getTime() > todayMidnight.getTime(),
        cardCount,
        entry,
        stickerId:
          entry?.stickerId ||
          (cardCount > 0 ? LIFE_STICKERS[(dayNum + i) % LIFE_STICKERS.length].id : undefined),
      });
    }
    return list;
  }, [instances, entries]);

  const recordedDaysCount = cells.filter((c) => Boolean(c.entry || c.cardCount > 0)).length;

  useEffect(() => {
    countBump.value = withSequence(
      withTiming(1.16, { duration: 130 }),
      withSpring(1, { damping: 12, stiffness: 240 })
    );
  }, [recordedDaysCount]);

  const countAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: countBump.value }],
  }));

  const handlePressCell = async (cell: CalendarDayCell) => {
    if (cell.isFuture) return;
    MicroSound.tick();
    if (Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
    setSelectedIso(cell.isoDate);

    const hadRecord = Boolean(cell.entry || cell.cardCount > 0);
    if (!hadRecord) {
      // 视频 04 核心交互：点击空格立刻建记录 + 圆心填满颜色 + 弹出面板自动聚焦输入框
      const created = await DailyJournalService.fillGapDate(cell.isoDate);
      setRecentlyFilledIso(cell.isoDate);
      if (onOpenDateEditor) {
        onOpenDateEditor(cell.isoDate, true, created);
      } else {
        onPressFillGap?.();
      }
      return;
    }

    if (onOpenDateEditor) {
      onOpenDateEditor(cell.isoDate, false, cell.entry);
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark
            ? 'rgba(17, 19, 27, 0.90)'
            : 'rgba(255, 255, 255, 0.96)',
          borderColor: colors.border,
        },
      ]}
    >
      {/* 顶部手账月历头图横幅（模仿视频 04 的 "Five weeks / 26 DAYS" 杂志排版 + 云梦贴纸） */}
      <View
        style={[
          styles.calendarBanner,
          {
            backgroundColor: isDark
              ? 'rgba(30, 38, 62, 0.85)'
              : '#EBF4FF',
          },
        ]}
      >
        <View style={styles.bannerLeft}>
          <Text
            style={[
              styles.bannerScript,
              { color: isDark ? colors.holoBlue : '#2563EB' },
            ]}
          >
            Five weeks,
          </Text>
          <View style={styles.bigDaysRow}>
            <Animated.Text
              style={[
                styles.bigDaysNum,
                { color: isDark ? '#F4F6FA' : '#141B2D' },
                countAnimStyle,
              ]}
            >
              {recordedDaysCount}
            </Animated.Text>
            <Text
              style={[
                styles.bigDaysUnit,
                { color: isDark ? '#F4F6FA' : '#141B2D' },
              ]}
            >
              DAYS
            </Text>
          </View>
          <Text
            style={[
              styles.bannerSub,
              { color: isDark ? 'rgba(244,246,250,0.68)' : 'rgba(20,27,45,0.62)' },
            ]}
          >
            点击虚线 + 空格，圆心即刻填色补记这一天
          </Text>
        </View>

        <View style={styles.bannerMascot}>
          <IpMascotSticker companionId="yunmeng" size={74} />
        </View>
      </View>

      {/* 星期表头 */}
      <View style={styles.weekHeader}>
        {WEEK_LABELS.map((w) => (
          <Text
            key={w}
            style={[styles.weekLabel, { color: colors.textSecondary }]}
          >
            {w}
          </Text>
        ))}
      </View>

      {/* 5 × 7 圆形贴纸月历矩阵 */}
      <View style={styles.grid}>
        {cells.map((cell, idx) => (
          <StickerDayOrb
            key={cell.isoDate}
            cell={cell}
            index={idx}
            selected={selectedIso === cell.isoDate}
            justFilled={recentlyFilledIso === cell.isoDate}
            isDark={isDark}
            accentColor={isDark ? colors.holoBlue : '#2563EB'}
            borderColor={colors.border}
            textPrimary={colors.textPrimary}
            textSecondary={colors.textSecondary}
            onPress={() => void handlePressCell(cell)}
          />
        ))}
      </View>

      {/* 底部图例摘要 */}
      <View
        style={[
          styles.footerLegend,
          { borderTopColor: colors.border },
        ]}
      >
        <View style={styles.legendLeft}>
          <SparkleGlyph size={12} color={colors.gold} />
          <Text style={[styles.legendText, { color: colors.textSecondary }]}>
            {`近五周已贴满 ${recordedDaysCount} / 35 天奇遇贴纸`}
          </Text>
        </View>
        {onPressFillGap && (
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={onPressFillGap}
            style={[
              styles.goPackChip,
              {
                backgroundColor: isDark
                  ? 'rgba(124, 232, 255, 0.14)'
                  : 'rgba(20, 27, 45, 0.07)',
              },
            ]}
          >
            <Text
              style={[
                styles.goPackChipText,
                { color: isDark ? colors.holoBlue : '#141B2D' },
              ]}
            >
              拆今日卡包 →
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
  calendarBanner: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    overflow: 'hidden',
  },
  bannerLeft: {
    flex: 1,
  },
  bannerScript: {
    fontSize: 12,
    fontStyle: 'italic',
    fontWeight: '700',
  },
  bigDaysRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    marginTop: 1,
  },
  bigDaysNum: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  bigDaysUnit: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  bannerSub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  bannerMascot: {
    marginLeft: 8,
  },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  weekLabel: {
    width: '13.6%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  cellCol: {
    width: '13.6%',
    alignItems: 'center',
  },
  cellTouch: {
    width: '100%',
    alignItems: 'center',
    gap: 3,
  },
  circleSlot: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  radialFillOrb: {
    width: '100%',
    height: '100%',
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCaption: {
    fontSize: 10,
  },
  todayBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
  },
  todayBadgeText: {
    fontSize: 9,
    fontWeight: '900',
  },
  footerLegend: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  goPackChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  goPackChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
});
