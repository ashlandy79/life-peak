import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { TaskItem } from '../types/task';
import { useTheme } from '../theme/ThemeContext';
import { DoodleCat } from './DoodleDeco';
import { typography, componentSizes } from '../theme/tokens';
import { SettingsRepository } from '../services/SettingsRepository';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface DailyTasksPanelProps {
  tasks: TaskItem[];
  onToggleTask: (taskId: string) => void;
  onPressTaskDetail?: (taskId: string) => void;
  onPressAllTasks?: () => void;
}

/**
 * iOS Reminders + Things 3 风格「今日充能小事」面板：
 * - 顶部流光充能进度槽，随完成数弹簧平滑推进
 * - 勾选瞬间触发弹性放大回弹微动效
 * - 点击任务行原位手风琴平滑展开体验指引、预计耗时与详情入口，不打断首页浏览心流
 */
export const DailyTasksPanel: React.FC<DailyTasksPanelProps> = ({
  tasks,
  onToggleTask,
  onPressTaskDetail,
  onPressAllTasks,
}) => {
  const { colors, isDark } = useTheme();
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [poppedTaskId, setPoppedTaskId] = useState<string | null>(null);

  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;
  const totalCount = Math.max(1, tasks.length);
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const barWidthSV = useSharedValue(progressPct);
  const checkPopSV = useSharedValue(1);
  const completeFlashSV = useSharedValue(0);

  useEffect(() => {
    barWidthSV.value = withSpring(progressPct, { damping: 16, stiffness: 145 });
    if (progressPct >= 100 && tasks.length > 0) {
      completeFlashSV.value = withSequence(
        withTiming(1, { duration: 220 }),
        withTiming(0.22, { duration: 520 })
      );
    } else {
      completeFlashSV.value = withTiming(0, { duration: 220 });
    }
  }, [progressPct, tasks.length]);

  const progressBgFillStyle = useAnimatedStyle(() => ({
    width: `${barWidthSV.value}%`,
  }));

  const completeGlowStyle = useAnimatedStyle(() => ({
    opacity: completeFlashSV.value,
  }));

  const popAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkPopSV.value }],
  }));

  const handleToggle = async (taskId: string) => {
    setPoppedTaskId(taskId);
    checkPopSV.value = withSequence(
      withTiming(1.18, { duration: 110 }),
      withSpring(1, { damping: 10, stiffness: 260 })
    );
    try {
      const s = await SettingsRepository.getSettings();
      if (s.hapticsEnabled && Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch {
      // ignore
    }
    onToggleTask(taskId);
  };

  const handleToggleExpand = (taskId: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedTaskId((prev) => (prev === taskId ? null : taskId));
  };

  const containerBg = isDark
    ? 'rgba(17, 19, 27, 0.86)'
    : 'rgba(255, 255, 255, 0.92)';
  const itemBg = isDark
    ? 'rgba(255, 255, 255, 0.03)'
    : 'rgba(13, 16, 23, 0.03)';
  const itemBorder = isDark
    ? 'rgba(255, 255, 255, 0.07)'
    : 'rgba(13, 16, 23, 0.08)';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: containerBg,
          borderColor: colors.border,
          marginHorizontal: componentSizes.pageHorizontalPadding,
        },
      ]}
    >
      {Platform.OS === 'web' && isDark && <div className="golden-sheen-beam-night" />}
      {Platform.OS === 'web' && !isDark && <div className="golden-sheen-beam-day" />}

      {/* 源自参考视频 02 · 进度就是底色：组件柔和底色本身从左向右随完成度平滑铺展，满格时整卡轻亮 */}
      <View style={styles.progressBgLayer} pointerEvents="none">
        <Animated.View
          style={[
            styles.progressBgFill,
            progressBgFillStyle,
            {
              backgroundColor:
                completedCount === tasks.length && tasks.length > 0
                  ? isDark
                    ? 'rgba(230, 201, 139, 0.16)'
                    : 'rgba(184, 138, 59, 0.13)'
                  : isDark
                  ? 'rgba(124, 232, 255, 0.11)'
                  : 'rgba(14, 165, 233, 0.085)',
            },
          ]}
        />
        <Animated.View
          style={[
            styles.completeGlowOverlay,
            completeGlowStyle,
            {
              backgroundColor: isDark
                ? 'rgba(230, 201, 139, 0.24)'
                : 'rgba(250, 204, 21, 0.18)',
            },
          ]}
        />
      </View>

      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Text style={[styles.titleText, { color: colors.textPrimary }]}>
            今日充能小事
          </Text>
          <Text style={[styles.opsTag, { color: colors.textSecondary }]}>
            {progressPct}%
          </Text>
        </View>

        <View style={styles.headerRightActions}>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(36, 68, 92, 0.08)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(36, 68, 92, 0.15)',
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: isDark ? colors.textPrimary : colors.brand }]}>
              {completedCount}/{tasks.length}
            </Text>
          </View>
          {onPressAllTasks && (
            <TouchableOpacity
              style={[
                styles.allTasksBtn,
                {
                  backgroundColor: isDark ? 'rgba(101, 189, 242, 0.12)' : 'rgba(36, 68, 92, 0.06)',
                  borderColor: isDark ? 'rgba(101, 189, 242, 0.3)' : 'rgba(36, 68, 92, 0.2)',
                },
              ]}
              onPress={onPressAllTasks}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text
                style={[
                  styles.allTasksBtnText,
                  { color: isDark ? colors.holoBlue : colors.brand },
                ]}
              >
                全部任务 →
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <Text style={[styles.subtitleText, { color: colors.textSecondary }]}>
        {completedCount === tasks.length
          ? '✦ 今日充能小事已全部收官，拼图碎片稳稳落袋'
          : '点按任务原位展开指引 · 勾选即推进底色并得拼图碎片'}
      </Text>

      {/* Task list with inline accordion */}
      <View style={styles.listContainer}>
        {tasks.map((task) => {
          const isDone = task.status === 'COMPLETED';
          const isExpanded = expandedTaskId === task.id;
          const isPopTarget = poppedTaskId === task.id;

          return (
            <View
              key={task.id}
              style={[
                styles.taskCardWrap,
                {
                  backgroundColor: itemBg,
                  borderColor: isExpanded
                    ? isDark
                      ? 'rgba(124, 232, 255, 0.35)'
                      : 'rgba(14, 165, 233, 0.35)'
                    : itemBorder,
                },
                isDone && !isExpanded && { opacity: 0.72 },
              ]}
            >
              <TouchableOpacity
                style={styles.taskItemRow}
                onPress={() => handleToggleExpand(task.id)}
                activeOpacity={0.78}
              >
                <TouchableOpacity
                  onPress={() => void handleToggle(task.id)}
                  activeOpacity={0.8}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Animated.View
                    style={[
                      styles.checkbox,
                      isPopTarget && popAnimStyle,
                      {
                        borderColor: isDone
                          ? colors.gold
                          : isDark
                          ? 'rgba(255, 255, 255, 0.3)'
                          : 'rgba(38, 56, 74, 0.35)',
                        backgroundColor: isDone
                          ? colors.brand
                          : isDark
                          ? 'rgba(0, 0, 0, 0.2)'
                          : 'rgba(255, 255, 255, 0.6)',
                      },
                    ]}
                  >
                    {isDone ? (
                      <Svg width={12} height={12} viewBox="0 0 24 24">
                        <Path
                          d="M20 6 L9 17 L4 12"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    ) : null}
                  </Animated.View>
                </TouchableOpacity>

                <View style={styles.taskTextWrapper}>
                  <Text
                    style={[
                      styles.taskTitle,
                      { color: colors.textPrimary },
                      isDone && {
                        textDecorationLine: 'line-through',
                        color: colors.textSecondary,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {task.title}
                  </Text>
                </View>

                {task.rewardPuzzlePieceIndex !== undefined && (
                  <View
                    style={[
                      styles.rewardTag,
                      {
                        backgroundColor: isDone
                          ? isDark
                            ? 'rgba(229, 194, 125, 0.15)'
                            : 'rgba(214, 174, 114, 0.18)'
                          : isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(0, 0, 0, 0.04)',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.rewardTagText,
                        { color: isDone ? colors.gold : colors.textSecondary },
                      ]}
                    >
                      {isDone ? '✦ 拼图已得' : '+1 拼图'}
                    </Text>
                  </View>
                )}

                <Text style={[styles.chevronText, { color: colors.textSecondary }]}>
                  {isExpanded ? '▴' : '▾'}
                </Text>
              </TouchableOpacity>

              {/* 原位弹簧展开详情抽屉 */}
              {isExpanded && (
                <View style={styles.accordionDrawer}>
                  <Text style={[styles.drawerDesc, { color: colors.textSecondary }]}>
                    {task.description}
                  </Text>
                  <View style={styles.drawerMetaRow}>
                    <Text style={[styles.drawerDuration, { color: colors.gold }]}>
                      {`⏱ 约 ${task.durationMinutes} 分钟 · ${task.categoryLabel}`}
                    </Text>
                    <View style={styles.drawerActions}>
                      {onPressTaskDetail && (
                        <TouchableOpacity
                          onPress={() => onPressTaskDetail(task.id)}
                          style={[
                            styles.drawerActionChip,
                            {
                              borderColor: colors.border,
                              backgroundColor: isDark
                                ? 'rgba(255,255,255,0.05)'
                                : 'rgba(0,0,0,0.04)',
                            },
                          ]}
                        >
                          <Text style={[styles.drawerActionText, { color: colors.textPrimary }]}>
                            沉浸页 ↗
                          </Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        onPress={() => void handleToggle(task.id)}
                        style={[
                          styles.drawerActionChip,
                          {
                            borderColor: isDone ? colors.border : colors.gold,
                            backgroundColor: isDone
                              ? 'transparent'
                              : isDark
                              ? 'rgba(229, 194, 125, 0.16)'
                              : 'rgba(214, 174, 114, 0.2)',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.drawerActionText,
                            { color: isDone ? colors.textSecondary : colors.gold },
                          ]}
                        >
                          {isDone ? '撤销完成' : '一键打卡 ✓'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </View>

      {/* 底部策展注脚 */}
      <View style={styles.footerRow}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          MICRO RITUALS // 完成小事积攒藏品碎片
        </Text>
        <DoodleCat size={20} color={colors.textSecondary} />
      </View>

      {Platform.OS === 'web' && (
      <style>{`
        .golden-sheen-beam-night {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1.5px;
          border-radius: 22px 22px 0 0;
          background: linear-gradient(90deg, rgba(229, 194, 125, 0) 0%, rgba(229, 194, 125, 0.7) 50%, rgba(229, 194, 125, 0) 100%);
          pointer-events: none;
        }
        .golden-sheen-beam-day {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1.5px;
          border-radius: 22px 22px 0 0;
          background: linear-gradient(90deg, rgba(214, 174, 114, 0) 0%, rgba(214, 174, 114, 0.6) 50%, rgba(214, 174, 114, 0) 100%);
          pointer-events: none;
        }
      `}</style>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: componentSizes.panelRadius,
    padding: 18,
    marginTop: 6,
    marginBottom: 16,
    borderWidth: 1.2,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  progressBgLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  progressBgFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
  },
  completeGlowOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleText: {
    fontSize: typography.sectionTitle.fontSize,
    fontWeight: '700',
    lineHeight: typography.sectionTitle.lineHeight,
    letterSpacing: 0.5,
  },
  opsTag: {
    marginLeft: 8,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    opacity: 0.7,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  allTasksBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  allTasksBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  energyTrack: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 8,
  },
  energyFill: {
    height: '100%',
    borderRadius: 2,
  },
  subtitleText: {
    fontSize: typography.caption.fontSize,
    lineHeight: typography.caption.lineHeight,
    marginBottom: 12,
    letterSpacing: 0.2,
  },
  listContainer: {
    gap: 8,
  },
  taskCardWrap: {
    borderRadius: componentSizes.cardRadius,
    borderWidth: 1,
    overflow: 'hidden',
  },
  taskItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  taskTextWrapper: {
    flex: 1,
  },
  taskTitle: {
    fontSize: typography.body.fontSize,
    lineHeight: typography.body.lineHeight,
    fontWeight: '600',
  },
  rewardTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginRight: 6,
  },
  rewardTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  chevronText: {
    fontSize: 12,
    fontWeight: '700',
    opacity: 0.65,
  },
  accordionDrawer: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 2,
    gap: 8,
  },
  drawerDesc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  drawerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  drawerDuration: {
    fontSize: 11,
    fontWeight: '700',
  },
  drawerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  drawerActionChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  drawerActionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 150, 150, 0.12)',
  },
  footerText: {
    fontSize: 12,
    fontWeight: '400',
    letterSpacing: 0.3,
  },
});
